import crypto from "crypto";

function getSigningSecret(): string {
  return (
    process.env.PRESCRIPTION_SIGNING_SECRET ||
    process.env.JWT_SECRET ||
    "stridex-dev-prescription-hmac-secret-change-in-vercel"
  );
}

function getEncryptionKey(): Buffer {
  const raw =
    process.env.DATA_ENCRYPTION_KEY ||
    process.env.PRESCRIPTION_SIGNING_SECRET ||
    process.env.JWT_SECRET ||
    "stridex-dev-aes-256-gcm-key-change-in-vercel-env";
  return crypto.createHash("sha256").update(raw).digest();
}

/**
 * AES-256-GCM authenticated field-level encryption for sensitive clinical data at rest.
 * Format: enc:v1:<ivHex>:<authTagHex>:<cipherHex>
 */
export function encryptField(plaintext: string | null | undefined): string | null {
  if (!plaintext) return null;
  if (plaintext.startsWith("enc:v1:")) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts AES-256-GCM encrypted fields; gracefully returns legacy plaintext values.
 */
export function decryptField(ciphertext: string | null | undefined): string | null {
  if (!ciphertext) return null;
  if (!ciphertext.startsWith("enc:v1:")) return ciphertext;
  try {
    const parts = ciphertext.split(":");
    if (parts.length !== 5) return ciphertext;
    const iv = Buffer.from(parts[2], "hex");
    const tag = Buffer.from(parts[3], "hex");
    const encrypted = Buffer.from(parts[4], "hex");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return "[Encrypted Data Unreadable]";
  }
}

/**
 * Generates a high-entropy Personal Recovery Key for self-service account recovery.
 */
export function generateRecoveryKey(): string {
  const bytes = crypto.randomBytes(8).toString("hex").toUpperCase();
  return `REC-${bytes.slice(0, 4)}-${bytes.slice(4, 8)}-${bytes.slice(8, 12)}-${bytes.slice(12, 16)}`;
}

/**
 * Generates a short-lived 15-minute Operator-assisted reset token.
 */
export function generateOneTimeResetToken(): string {
  return `RST-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
}

export function sha256Token(value: string): string {
  return crypto.createHash("sha256").update(value.trim()).digest("hex");
}

export interface PrescriptionSignPayload {
  patientId: string;
  prescribedByDoctorId: string;
  createdByRole: string;
  version: number;
  targetCurrentMa: number;
  pulseWidthUs: number;
  frequencyHz: number;
  comfortMinMa: number;
  comfortMaxMa: number;
}

export function buildCanonicalPrescriptionString(payload: PrescriptionSignPayload): string {
  return [
    `patient:${payload.patientId}`,
    `doctor:${payload.prescribedByDoctorId}`,
    `role:${payload.createdByRole}`,
    `v:${payload.version}`,
    `mA:${payload.targetCurrentMa}`,
    `us:${payload.pulseWidthUs}`,
    `Hz:${payload.frequencyHz}`,
    `cMin:${payload.comfortMinMa}`,
    `cMax:${payload.comfortMaxMa}`,
  ].join("|");
}

export function signPrescriptionPayload(payload: PrescriptionSignPayload): string {
  const canonical = buildCanonicalPrescriptionString(payload);
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(canonical)
    .digest("hex");
}

export function verifyPrescriptionSignature(
  payload: PrescriptionSignPayload,
  signature: string
): boolean {
  const expected = signPrescriptionPayload(payload);
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
