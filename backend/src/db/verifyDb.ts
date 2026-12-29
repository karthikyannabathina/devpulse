import "dotenv/config";
import { prisma } from "./prisma.js";

async function main() {
  const testEmail = `verify-${Date.now()}@devpulse.local`;

  console.log("1. Creating temporary test user...");
  const created = await prisma.user.create({
    data: {
      name: "DB Verification User",
      email: testEmail,
      passwordHash: "temporary-hash-not-a-real-password",
    },
  });

  try {
    console.log("2. Reading test user back...");
    const found = await prisma.user.findUnique({
      where: { id: created.id },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    if (!found) {
      throw new Error("Failed to read back temporary test user!");
    }

    console.log("   Read succeeded:", found);
  } finally {
    console.log("3. Deleting temporary test user...");
    await prisma.user.delete({ where: { id: created.id } });
    console.log("   Cleanup complete. No test data left behind.");
  }
}

main()
  .catch((err) => {
    console.error("Database verification failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });