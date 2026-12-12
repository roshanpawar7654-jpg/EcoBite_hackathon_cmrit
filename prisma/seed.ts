import { runSeed } from "../lib/seed";
import { prisma } from "../lib/prisma";

async function main() {
  console.log("Seeding EcoBite Bengaluru database...");
  await runSeed(true);
  console.log("Seed complete!");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
