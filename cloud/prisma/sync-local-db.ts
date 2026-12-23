import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { Prisma, PrismaClient } from "@prisma/client";

/**
 * Loads key=value pairs from .env without overriding already-set process.env keys.
 */
function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const CLOUD_URL = process.env.DATABASE_URL || "";
const LOCAL_URL = process.env.LOCAL_DATABASE_URL || "";
const WATCH_MODE = process.argv.includes("--watch");

function validateLocalUrl(urlStr: string): URL {
  if (!urlStr || urlStr.includes("YOUR_POSTGRES_PASSWORD")) {
    console.error(
      "\n[ERROR] Please set your local PostgreSQL 18 password in .env under LOCAL_DATABASE_URL:\n" +
        '  LOCAL_DATABASE_URL="postgresql://postgres:YOUR_ACTUAL_PASSWORD@localhost:5432/stridex_db?schema=public"\n'
    );
    process.exit(1);
  }
  try {
    return new URL(urlStr);
  } catch {
    console.error("\n[ERROR] LOCAL_DATABASE_URL is not a valid PostgreSQL URL.\n");
    process.exit(1);
  }
}

async function ensureLocalDatabaseExists(parsedLocal: URL) {
  const dbName = parsedLocal.pathname.replace(/^\/+/, "") || "stridex_db";
  const adminUrl = new URL(parsedLocal.toString());
  adminUrl.pathname = "/postgres";
  adminUrl.search = "";

  const adminPrisma = new PrismaClient({
    datasources: { db: { url: adminUrl.toString() } },
  });

  try {
    const rows = await adminPrisma.$queryRawUnsafe<Array<{ exists: boolean }>>(
      `SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AS "exists"`,
      dbName
    );
    if (!rows[0]?.exists) {
      console.log(`Creating local PostgreSQL database "${dbName}" on ${parsedLocal.host}...`);
      const safeIdent = dbName.replace(/"/g, '""');
      await adminPrisma.$executeRawUnsafe(`CREATE DATABASE "${safeIdent}"`);
      console.log(`Created local database "${dbName}".`);
    } else {
      console.log(`Local PostgreSQL database "${dbName}" found on ${parsedLocal.host}.`);
    }
  } finally {
    await adminPrisma.$disconnect();
  }
}

function pushSchemaToLocal(localUrl: string) {
  console.log("Applying StrideX 10-table 3NF Prisma schema to local PostgreSQL...");
  const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
  execFileSync(npxBin, ["prisma", "db", "push", "--skip-generate", "--accept-data-loss"], {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      DATABASE_URL: localUrl,
    },
  });
}

async function mirrorCloudToLocal(cloudPrisma: PrismaClient, localPrisma: PrismaClient) {
  const [
    users,
    doctors,
    patients,
    prescriptions,
    auditLogs,
    exerciseCatalog,
    patientExercises,
    gaitSessions,
    faultLogs,
    securityLogs,
  ] = await Promise.all([
    cloudPrisma.user.findMany({ orderBy: { createdAt: "asc" } }),
    cloudPrisma.doctor.findMany({ orderBy: { createdAt: "asc" } }),
    cloudPrisma.patient.findMany({ orderBy: { createdAt: "asc" } }),
    cloudPrisma.prescription.findMany({ orderBy: { createdAt: "asc" } }),
    cloudPrisma.prescriptionAuditLog.findMany({ orderBy: { createdAt: "asc" } }),
    cloudPrisma.exerciseCatalog.findMany({ orderBy: { createdAt: "asc" } }),
    cloudPrisma.patientExercise.findMany({ orderBy: { createdAt: "asc" } }),
    cloudPrisma.gaitSession.findMany({ orderBy: { recordedAt: "asc" } }),
    cloudPrisma.stimulationFaultLog.findMany({ orderBy: { occurredAt: "asc" } }),
    cloudPrisma.authSecurityLog.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  // 1. Users
  for (const u of users) {
    await localPrisma.user.upsert({
      where: { id: u.id },
      update: u,
      create: u,
    });
  }

  // 2. Doctors
  for (const d of doctors) {
    await localPrisma.doctor.upsert({
      where: { id: d.id },
      update: d,
      create: d,
    });
  }

  // 3. Patients
  for (const p of patients) {
    await localPrisma.patient.upsert({
      where: { id: p.id },
      update: p,
      create: p,
    });
  }

  // 4. Prescriptions
  for (const rx of prescriptions) {
    await localPrisma.prescription.upsert({
      where: { id: rx.id },
      update: rx,
      create: rx,
    });
  }

  // 5. Prescription Audit Logs
  for (const log of auditLogs) {
    const payload = {
      ...log,
      previousValues:
        log.previousValues === null
          ? Prisma.DbNull
          : (log.previousValues as Prisma.InputJsonValue),
      newValues: log.newValues as Prisma.InputJsonValue,
    };
    await localPrisma.prescriptionAuditLog.upsert({
      where: { id: log.id },
      update: payload,
      create: payload,
    });
  }

  // 6. Exercise Catalog (Master 3NF Table)
  for (const cat of exerciseCatalog) {
    await localPrisma.exerciseCatalog.upsert({
      where: { id: cat.id },
      update: cat,
      create: cat,
    });
  }

  // 7. Patient Exercises (Normalized Assignment Table)
  for (const pe of patientExercises) {
    await localPrisma.patientExercise.upsert({
      where: { id: pe.id },
      update: pe,
      create: pe,
    });
  }

  // 7. Gait Sessions
  for (const gs of gaitSessions) {
    await localPrisma.gaitSession.upsert({
      where: { id: gs.id },
      update: gs,
      create: gs,
    });
  }

  // 8. Stimulation Fault Logs
  for (const fl of faultLogs) {
    await localPrisma.stimulationFaultLog.upsert({
      where: { id: fl.id },
      update: fl,
      create: fl,
    });
  }

  // 9. Auth Security Logs
  for (const sl of securityLogs) {
    await localPrisma.authSecurityLog.upsert({
      where: { id: sl.id },
      update: sl,
      create: sl,
    });
  }

  const stamp = new Date().toLocaleTimeString();
  console.log(
    `[${stamp}] Local PostgreSQL synced! ` +
      `Users: ${users.length}, Doctors: ${doctors.length}, Patients: ${patients.length}, ` +
      `Prescriptions: ${prescriptions.length}, ExerciseCatalog: ${exerciseCatalog.length}, ` +
      `PatientExercises: ${patientExercises.length}, ` +
      `GaitSessions: ${gaitSessions.length}, FaultLogs: ${faultLogs.length}, SecurityLogs: ${securityLogs.length}`
  );
}

async function main() {
  const parsedLocal = validateLocalUrl(LOCAL_URL);
  await ensureLocalDatabaseExists(parsedLocal);
  pushSchemaToLocal(LOCAL_URL);

  if (!CLOUD_URL || CLOUD_URL === LOCAL_URL) {
    console.log(
      "\nLocal schema is ready! Run `DATABASE_URL=$env:LOCAL_DATABASE_URL npm run db:seed` if you want demo records."
    );
    return;
  }

  const cloudPrisma = new PrismaClient({
    datasources: { db: { url: CLOUD_URL } },
  });
  const localPrisma = new PrismaClient({
    datasources: { db: { url: LOCAL_URL } },
  });

  try {
    console.log("\nMirroring all records from Cloud PostgreSQL -> Local PostgreSQL 18...");
    await mirrorCloudToLocal(cloudPrisma, localPrisma);

    if (WATCH_MODE) {
      console.log("\nLive watch active (re-syncing Cloud -> Local every 15s). Press Ctrl+C to stop.");
      setInterval(async () => {
        try {
          await mirrorCloudToLocal(cloudPrisma, localPrisma);
        } catch (err) {
          console.error("Watch sync error:", err instanceof Error ? err.message : err);
        }
      }, 15000);
    } else {
      await Promise.all([cloudPrisma.$disconnect(), localPrisma.$disconnect()]);
      console.log(
        "\nDone! You can now inspect `stridex_db` locally in pgAdmin 4 (localhost:5432) or run `npm run db:local:studio`."
      );
    }
  } catch (err) {
    await Promise.all([cloudPrisma.$disconnect(), localPrisma.$disconnect()]);
    throw err;
  }
}

main().catch((err) => {
  console.error("\nLocal DB sync failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
