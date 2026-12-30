
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

export async function DELETE(req: Request) {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { ok: false, error: "You are signed out." },
      { status: 401 }
    );
  }

  const batchId = new URL(req.url).pathname.split("/").filter(Boolean).at(-1);

  if (!batchId) {
    return NextResponse.json(
      { ok: false, error: "Missing import ID." },
      { status: 400 }
    );
  }

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const batch = await tx.importBatch.findFirst({
          where: {
            id: batchId,
            organizationId: session.orgId,
          },
          include: {
            rows: {
              select: {
                storeId: true,
                date: true,
              },
            },
          },
        });

        if (!batch) return null;

        const affected = batch.rows;
        const restorations = [];

        for (const key of affected) {
          const previousImport = await tx.importRow.findFirst({
            where: {
              storeId: key.storeId,
              date: key.date,
              batchId: { not: batchId },
            },
            orderBy: [
              { batch: { importedAt: "desc" } },
              { id: "desc" },
            ],
          });

          const baseline = previousImport
            ? null
            : await tx.dailyStatBaseline.findUnique({
                where: {
                  storeId_date: {
                    storeId: key.storeId,
                    date: key.date,
                  },
                },
              });

          restorations.push({ key, previousImport, baseline });
        }

        await tx.importBatch.delete({
          where: { id: batchId },
        });

        for (const { key, previousImport, baseline } of restorations) {
          const source = previousImport ?? baseline;

          if (source) {
            await tx.dailyStat.upsert({
              where: {
                storeId_date: {
                  storeId: key.storeId,
                  date: key.date,
                },
              },
              update: {
                sales: source.sales,
                salesTarget: source.salesTarget,
                activations: source.activations,
                upgrades: source.upgrades,
                accessoryRevenue: source.accessoryRevenue,
                laborHours: source.laborHours,
              },
              create: {
                storeId: key.storeId,
                date: key.date,
                sales: source.sales,
                salesTarget: source.salesTarget,
                activations: source.activations,
                upgrades: source.upgrades,
                accessoryRevenue: source.accessoryRevenue,
                laborHours: source.laborHours,
              },
            });

            if (baseline) {
              await tx.dailyStatBaseline.delete({
                where: {
                  storeId_date: {
                    storeId: key.storeId,
                    date: key.date,
                  },
                },
              });
            }
          } else {
            await tx.dailyStat.deleteMany({
              where: {
                storeId: key.storeId,
                date: key.date,
              },
            });
          }
        }

        return {
          deletedRows: affected.length,
          filename: batch.filename,
        };
      },
      {
        maxWait: 10000,
        timeout: 30000,
      }
    );

    if (!result) {
      return NextResponse.json(
        { ok: false, error: "Import not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error("Import deletion failed:", error);

    return NextResponse.json(
      { ok: false, error: "Could not safely delete this import." },
      { status: 500 }
    );
  }
}
