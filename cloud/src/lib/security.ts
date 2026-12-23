import { NextRequest } from "next/server";
import { prisma } from "./prisma";

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Enforces strict clinical password policy:
 * - Minimum 8 characters
 * - At least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character
 */
export function validateStrongPassword(password: string): PasswordValidationResult {
  const errors: string[] = [];
  if (password.length < 8) errors.push("at least 8 characters");
  if (!/[A-Z]/.test(password)) errors.push("an uppercase letter");
  if (!/[a-z]/.test(password)) errors.push("a lowercase letter");
  if (!/[0-9]/.test(password)) errors.push("a number");
  if (!/[^A-Za-z0-9]/.test(password)) errors.push("a special character");

  return { valid: errors.length === 0, errors };
}

export function validateUsernameFormat(username: string): string | null {
  const cleaned = username.trim();
  if (cleaned.length < 2 || cleaned.length > 64) {
    return "Username must be between 2 and 64 characters.";
  }
  if (/[\u0000-\u001F\u007F]/.test(cleaned)) {
    return "Username cannot contain control characters.";
  }
  return null;
}

/**
 * Masks an email address with asterisks so the owner recognizes it without revealing the full address.
 * Example: "rameesha.p@gmail.com" -> "ram*******@gm***.com"
 */
export function maskEmail(email: string): string {
  const [local, domain] = email.trim().split("@");
  if (!local || !domain) return "***@***";

  const visibleLocal = Math.max(1, Math.min(3, Math.ceil(local.length * 0.35)));
  const maskedLocal =
    local.slice(0, visibleLocal) +
    "*".repeat(Math.max(3, local.length - visibleLocal));

  const dotIdx = domain.lastIndexOf(".");
  if (dotIdx <= 1) {
    const visibleDom = Math.max(1, Math.floor(domain.length / 2));
    return `${maskedLocal}@${domain.slice(0, visibleDom)}${"*".repeat(
      Math.max(2, domain.length - visibleDom)
    )}`;
  }

  const domName = domain.slice(0, dotIdx);
  const tld = domain.slice(dotIdx);
  const visibleDom = Math.max(1, Math.min(2, Math.ceil(domName.length * 0.4)));
  const maskedDom =
    domName.slice(0, visibleDom) +
    "*".repeat(Math.max(3, domName.length - visibleDom));

  return `${maskedLocal}@${maskedDom}${tld}`;
}

export function getClientMetadata(req: NextRequest): {
  ipAddress: string;
  userAgent: string;
} {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress = forwarded
    ? forwarded.split(",")[0].trim()
    : req.headers.get("x-real-ip") || "unknown";
  const userAgent = (req.headers.get("user-agent") || "unknown").slice(0, 200);
  return { ipAddress, userAgent };
}

/**
 * Verifies same-origin for cookie-authenticated mutating requests (CSRF defense).
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!origin || !host) return true; // Non-browser clients without Origin

  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export async function logSecurityEvent(params: {
  userId?: string | null;
  username: string;
  eventType:
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "ACCOUNT_LOCKED"
  | "CREDENTIALS_UPDATED"
  | "PASSWORD_RECOVERED"
  | "RESET_TOKEN_ISSUED"
  | "EMAIL_RECOVERY_SENT"
  | "LOGOUT";
  req?: NextRequest;
  details?: string;
}) {
  try {
    const meta = params.req
      ? getClientMetadata(params.req)
      : { ipAddress: null, userAgent: null };

    await prisma.authSecurityLog.create({
      data: {
        userId: params.userId ?? null,
        username: params.username,
        eventType: params.eventType,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        details: params.details ?? null,
      },
    });
  } catch (err) {
    console.error("Security log error:", err);
  }
}
