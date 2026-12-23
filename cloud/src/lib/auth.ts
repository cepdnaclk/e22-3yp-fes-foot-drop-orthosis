import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import { verifySameOrigin } from "./security";
import {
  AUTH_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "./jwt";

export {
  AUTH_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
};

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await verifySessionToken(token);
  if (!session) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      isActive: true,
      tokenVersion: true,
      username: true,
      email: true,
      fullName: true,
      mustChangePassword: true,
    },
  });

  if (!dbUser || !dbUser.isActive) return null;
  if (session.tokenVersion && dbUser.tokenVersion !== session.tokenVersion) {
    return null;
  }

  return {
    ...session,
    username: dbUser.username,
    email: dbUser.email,
    fullName: dbUser.fullName,
    mustChangePassword: dbUser.mustChangePassword,
  };
}

export async function getSessionFromRequest(
  req: NextRequest
): Promise<{ session: SessionPayload | null; isBearer: boolean }> {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) {
      return { session: await verifySessionToken(bearer), isBearer: true };
    }
  }
  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!cookieToken) return { session: null, isBearer: false };
  return { session: await verifySessionToken(cookieToken), isBearer: false };
}

export async function requireApiRole(
  req: NextRequest,
  allowedRoles: UserRole[]
): Promise<
  | { ok: true; session: SessionPayload }
  | { ok: false; response: NextResponse }
> {
  const { session, isBearer } = await getSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }

  if (!isBearer && !verifySameOrigin(req)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Cross-origin state-changing request blocked." },
        { status: 403 }
      ),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Access denied for role ${session.role}. Required: ${allowedRoles.join(" or ")}`,
        },
        { status: 403 }
      ),
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { isActive: true, tokenVersion: true, mustChangePassword: true },
  });

  if (!dbUser || !dbUser.isActive) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Account is disabled or no longer active." },
        { status: 401 }
      ),
    };
  }

  if (session.tokenVersion && dbUser.tokenVersion !== session.tokenVersion) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Session revoked due to credential update. Please sign in again." },
        { status: 401 }
      ),
    };
  }

  return {
    ok: true,
    session: {
      ...session,
      mustChangePassword: dbUser.mustChangePassword,
    },
  };
}
