import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const rand = (min: number, max: number) =>
  Math.round((min + Math.random() * (max - min)) * 100) / 100;
const randInt = (min: number, max: number) =>
  Math.floor(min + Math.random() * (max - min + 1));

async function main() {
  // Clear old data so you can re-run the seed safely
  await prisma.dailyStat.deleteMany();
  await prisma.store.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const org = await prisma.organization.create({
    data: { name: "Demo Wireless Group" },
  });

  await prisma.user.create({
    data: {
      email: "owner@demo.com",
      passwordHash: await bcrypt.hash("demo1234", 10),
      organizationId: org.id,
    },
  });

  // Each store has a performance level so the ranking is not random noise
  const storeConfigs = [
    { name: "Birmingham", strength: 1.1 },
    { name: "Montgomery", strength: 0.95 },
    { name: "Mobile", strength: 0.75 },
  ];

  for (const cfg of storeConfigs) {
    const store = await prisma.store.create({
      data: { name: cfg.name, organizationId: org.id },
    });

    const stats = [];
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - i);

      const target = 1800;
      stats.push({
        storeId: store.id,
        date,
        salesTarget: target,
        sales: rand(target * 0.6, target * 1.15) * cfg.strength,
        activations: Math.round(randInt(8, 24) * cfg.strength),
        upgrades: Math.round(randInt(3, 12) * cfg.strength),
        accessoryRevenue: rand(150, 600) * cfg.strength,
        laborHours: rand(24, 40),
      });
    }
    await prisma.dailyStat.createMany({ data: stats });
  }

  console.log("Seeded 3 stores x 30 days");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());