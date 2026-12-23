import { ensureDatabaseSeeded } from "../src/lib/auto-seed";
import { prisma } from "../src/lib/prisma";

async function main() {
  await ensureDatabaseSeeded();
  const [users, doctors, patients, sessions] = await Promise.all([
    prisma.user.count(),
    prisma.doctor.count(),
    prisma.patient.count(),
    prisma.gaitSession.count(),
  ]);
  console.log(
    `StrideX DB seeded: ${users} users, ${doctors} doctors, ${patients} patients, ${sessions} gait sessions.`
  );
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
