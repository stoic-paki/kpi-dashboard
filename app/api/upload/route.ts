// app/api/upload/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { parseStatsCsv } from "@/lib/csv";

export const runtime = "nodejs";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 1000;

const fail = (status: number, errors: string[], errorCount = errors.length) =>
  NextResponse.json({ ok: false, errors, errorCount }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return fail(401, ["You are signed out. Log in again."]);

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return fail(400, ["Could not read the upload."]);
  }
  if (!(file instanceof File)) return fail(400, ["No file was sent."]);
  if (file.size === 0) return fail(400, ["The file is empty."]);
  if (file.size > MAX_BYTES) return fail(413, ["The file is larger than 2 MB."]);

  const { rows, errors, errorCount } = parseStatsCsv(await file.text(), MAX_ROWS);
  if (errorCount > 0) return fail(422, errors, errorCount);

  const orgId = session.orgId;

  try {
    // Find stores for this organization, create any that are new
    const names = Array.from(new Set(rows.map((r) => r.store)));
    let stores = await prisma.store.findMany({
      where: { organizationId: orgId, name: { in: names } },
    });
    const known = new Set(stores.map((s) => s.name));
    const missing = names.filter((n) => !known.has(n));

    if (missing.length) {
      await prisma.store.createMany({
        data: missing.map((name) => ({ name, organizationId: orgId })),
      });
      stores = await prisma.store.findMany({
        where: { organizationId: orgId, name: { in: names } },
      });
    }
    const storeId = new Map(stores.map((s) => [s.name, s.id]));

    // One transaction: either every row lands or none do.
    // The unique key (storeId, date) means a repeat upload replaces rows.
    await prisma.$transaction(
      rows.map((r) => {
        const data = {
          sales: r.sales,
          salesTarget: r.target,
          activations: r.activations,
          upgrades: r.upgrades,
          accessoryRevenue: r.accessories,
          laborHours: r.laborHours,
        };
        const sid = storeId.get(r.store)!;
        const date = new Date(`${r.date}T00:00:00Z`);
        return prisma.dailyStat.upsert({
          where: { storeId_date: { storeId: sid, date } },
          update: data,
          create: { storeId: sid, date, ...data },
        });
      })
    );

    const dates = rows.map((r) => r.date).sort();
    return NextResponse.json({
      ok: true,
      rows: rows.length,
      storesCreated: missing.length,
      from: dates[0],
      to: dates[dates.length - 1],
    });
  } catch (err) {
    console.error("CSV upload failed", err);
    return fail(500, ["Something went wrong saving the data. Nothing was imported."]);
  }
}