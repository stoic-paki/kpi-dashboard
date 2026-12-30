
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { ok: false, error: "You are signed out." },
      { status: 401 }
    );
  }

  try {
    const imports = await prisma.importBatch.findMany({
      where: {
        organizationId: session.orgId,
      },
      orderBy: {
        importedAt: "desc",
      },
      select: {
        id: true,
        filename: true,
        importedAt: true,
        rowCount: true,
      },
    });

    return NextResponse.json({
      ok: true,
      imports,
    });
  } catch (error) {
    console.error("Could not load import history:", error);

    return NextResponse.json(
      { ok: false, error: "Could not load import history." },
      { status: 500 }
    );
  }
}

