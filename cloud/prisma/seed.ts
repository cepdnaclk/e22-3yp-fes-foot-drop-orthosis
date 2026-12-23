import { ensureDatabaseSeeded } from "../src/lib/auto-seed";
import { ensureExerciseCatalogSeeded } from "../src/lib/exercise-catalog";
import { prisma } from "../src/lib/prisma";

async function main() {
  await ensureExerciseCatalogSeeded();
  await ensureDatabaseSeeded();
  const [users, doctors, patients, catalog, assignments, sessions] = await Promise.all([
    prisma.user.count(),
    prisma.doctor.count(),
    prisma.patient.count(),
    prisma.exerciseCatalog.count(),
    prisma.patientExercise.count(),
    prisma.gaitSession.count(),
  ]);
  console.log(
    `StrideX DB seeded: ${users} users, ${doctors} doctors, ${patients} patients, ${catalog} catalog exercises, ${assignments} patient exercise assignments, ${sessions} gait sessions.`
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
