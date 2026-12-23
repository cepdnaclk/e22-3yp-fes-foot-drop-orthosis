import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const localUrl = process.env.LOCAL_DATABASE_URL || "";
if (!localUrl || localUrl.includes("YOUR_POSTGRES_PASSWORD")) {
  console.error(
    '\n[ERROR] Set your PostgreSQL 18 password in .env under LOCAL_DATABASE_URL first:\n  LOCAL_DATABASE_URL="postgresql://postgres:YOUR_ACTUAL_PASSWORD@localhost:5432/stridex_db?schema=public"\n'
  );
  process.exit(1);
}

console.log("Opening Prisma Studio connected to LOCAL PostgreSQL (http://localhost:5556)...");
const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
const child = spawn(npxBin, ["prisma", "studio", "--port", "5556"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    DATABASE_URL: localUrl,
  },
});

child.on("exit", (code) => process.exit(code ?? 0));
