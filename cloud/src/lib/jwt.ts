import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@prisma/client";

export const AUTH_COOKIE_NAME = "stridex_session";

export interface SessionPayload {
  userId: string;
  username: string;
  email?: string | null;
  fullName: string;
  role: UserRole;
  doctorId?: string | null;
  patientId?: string | null;
  tokenVersion?: number;
  mustChangePassword?: boolean;
}

function getJwtSecretKey(): Uint8Array {
  const secret =
    process.env.JWT_SECRET || "stridex-dev-jwt-secret-replace-in-vercel-env";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload,
  expiresIn = "12h"
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (!payload.userId || !payload.role) return null;
    return {
      userId: String(payload.userId),
      username: String(payload.username || ""),
      email: payload.email ? String(payload.email) : null,
      fullName: String(payload.fullName || ""),
      role: payload.role as UserRole,
      doctorId: payload.doctorId ? String(payload.doctorId) : null,
      patientId: payload.patientId ? String(payload.patientId) : null,
      tokenVersion:
        typeof payload.tokenVersion === "number" ? payload.tokenVersion : 1,
      mustChangePassword: Boolean(payload.mustChangePassword),
    };
  } catch {
    return null;
  }
}
