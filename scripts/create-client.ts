// scripts/create-client.ts
//
// Creates one client: an organization, a login user and their stores.
//
// Usage (from the project root):
//   npx tsx --env-file=.env scripts/create-client.ts \
//     --org "Acme Wireless" --email owner@acme.com --stores "Downtown,Mall Kiosk"
//
// Optional:
//   --password "..."   Choose the password. If left out, a random one is generated.
//   --dry-run          Check the inputs and show what would happen. Touches no database.
//
// It uses whatever DATABASE_URL is in .env, so check which database that is first.

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";

const USAGE = `Usage:
  npx tsx --env-file=.env scripts/create-client.ts --org "Name" --email a@b.com --stores "Store 1,Store 2" [--password "..."] [--dry-run]`;

function die(msg: string): never {
  console.error(`\nError: ${msg}\n`);
  process.exit(1);
}

let values: ReturnType<typeof parseArgs>["values"];
try {
  values = parseArgs({
    options: {
      org: { type: "string" },
      email: { type: "string" },
      password: { type: "string" },
      stores: { type: "string" },
      "dry-run": { type: "boolean" },
    },
  }).values;
} catch (e) {
  die(`${(e as Error).message}\n${USAGE}`);
}

const orgName = String(values.org ?? "").trim();
const email = String(values.email ?? "").trim().toLowerCase();
const dryRun = Boolean(values["dry-run"]);
const storeNames = Array.from(
  new Set(
    String(values.stores ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  )
);

if (!orgName) die(`--org is required.\n${USAGE}`);
if (orgName.length > 100) die("--org is longer than 100 characters.");
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) die(`--email "${email}" is not a valid email address.`);
if (storeNames.length === 0) die(`--stores is required, comma separated.\n${USAGE}`);
if (storeNames.some((s) => s.length > 100)) die("A store name is longer than 100 characters.");

const generated = values.password === undefined;
const password = generated
  ? randomBytes(9).toString("base64url") // 12 characters
  : String(values.password);
if (password.length < 8) die("The password must be at least 8 characters.");

async function main() {
  if (dryRun) {
    console.log("\nDry run. Nothing was written to any database.\n");
    console.log(`Organization: ${orgName}`);
    console.log(`Login email:  ${email}`);
    console.log(`Stores:       ${storeNames.join(", ")}`);
    console.log(`Password:     ${generated ? "(random, would be generated)" : "(as given)"}`);
    // Make sure hashing works, same cost the app's login can verify
    const hash = await bcrypt.hash(password, 12);
    console.log(`Hash check:   ${(await bcrypt.compare(password, hash)) ? "ok" : "FAILED"}\n`);
    return;
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) die(`A user with ${email} already exists. Nothing was created.`);

    const passwordHash = await bcrypt.hash(password, 12);

    // One nested create, so the organization, user and stores all exist or none do
    const org = await prisma.organization.create({
      data: {
        name: orgName,
        users: { create: { email, passwordHash } },
        stores: { create: storeNames.map((name) => ({ name })) },
      },
      include: { stores: true },
    });

    console.log("\nClient created.\n");
    console.log(`Organization: ${org.name}`);
    console.log(`Stores:       ${org.stores.map((s: { name: string }) => s.name).join(", ")}`);
    console.log(`Login email:  ${email}`);
    console.log(`Password:     ${password}${generated ? "   (random, copy it now, it is not stored anywhere)" : ""}\n`);
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      die(`A user with ${email} already exists. Nothing was created.`);
    }
    throw e;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("\nFailed. Nothing was created.\n");
  console.error(e);
  process.exit(1);
});