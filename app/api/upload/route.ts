import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { parseStatsCsv } from "@/lib/csv";

export const runtime = "nodejs";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 1000;

const fail = (status: number, errors: string[], errorCount = errors.length) =>
  NextResponse.json(
    { ok: false, errors, errorCount },
    { status }
  );

export async function POST(req: Request) {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { ok: false, error: "You are signed out." },
      { status: 401 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return fail(400, ["Please select a CSV file."]);
    }

    if (file.size === 0) {
      return fail(400, ["The uploaded file is empty."]);
    }

    if (file.size > MAX_BYTES) {
      return fail(413, ["File is too large. Maximum size is 2 MB."]);
    }

    const parsed = parseStatsCsv(await file.text(), MAX_ROWS);

    if (parsed.errorCount > 0) {
      return fail(422, parsed.errors, parsed.errorCount);
    }

    if (parsed.rows.length === 0) {
      return fail(422, ["The CSV contains no valid data rows."]);
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const storeMap = new Map<string, string>();
        let storesCreated = 0;

        const batch = await tx.importBatch.create({
          data: {
            organizationId: session.orgId,
            filename: file.name,
            rowCount: parsed.rows.length,
          },
        });

        const importRows = [];

        for (const row of parsed.rows) {
          const storeKey = row.store.trim().toLowerCase();

          let storeId = storeMap.get(storeKey);

          if (!storeId) {
            const existingStore = await tx.store.findFirst({
              where: {
                organizationId: session.orgId,
                name: {
                  equals: row.store.trim(),
                  mode: "insensitive",
                },
              },
              select: {
                id: true,
              },
            });

            if (existingStore) {
              storeId = existingStore.id;
            } else {
              const newStore = await tx.store.create({
                data: {
                  name: row.store.trim(),
                  organizationId: session.orgId,
                },
                select: {
                  id: true,
                },
              });

              storeId = newStore.id;
              storesCreated++;
            }

            storeMap.set(storeKey, storeId);
          }

          const date = new Date(`${row.date}T00:00:00.000Z`);

          const values = {
            sales: row.sales,
            salesTarget: row.target,
            activations: row.activations,
            upgrades: row.upgrades,
            accessoryRevenue: row.accessories,
            laborHours: row.laborHours,
          };

          importRows.push({
            batchId: batch.id,
            storeId,
            date,
            ...values,
          });

          const existingStat = await tx.dailyStat.findUnique({
            where: {
              storeId_date: {
                storeId,
                date,
              },
            },
          });

          if (existingStat) {
            await tx.dailyStatBaseline.createMany({
              data: [
                {
                  storeId,
                  date,
                  sales: existingStat.sales,
                  salesTarget: existingStat.salesTarget,
                  activations: existingStat.activations,
                  upgrades: existingStat.upgrades,
                  accessoryRevenue: existingStat.accessoryRevenue,
                  laborHours: existingStat.laborHours,
                },
              ],
              skipDuplicates: true,
            });
          }

          await tx.dailyStat.upsert({
            where: {
              storeId_date: {
                storeId,
                date,
              },
            },
            update: values,
            create: {
              storeId,
              date,
              ...values,
            },
          });
        }

        await tx.importRow.createMany({
          data: importRows,
        });

        return {
          batchId: batch.id,
          rows: parsed.rows.length,
          storesCreated,
          from: parsed.rows[0].date,
          to: parsed.rows[parsed.rows.length - 1].date,
        };
      },
      {
        maxWait: 10000,
        timeout: 30000,
      }
    );

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error("CSV upload failed:", error);

    return NextResponse.json(
      {
        ok: false,
        error: "Could not process the CSV upload.",
      },
      { status: 500 }
    );
  }
}