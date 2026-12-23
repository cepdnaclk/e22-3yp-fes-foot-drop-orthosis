import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE_NAME, getSessionFromRequest } from "@/lib/auth";
import { logSecurityEvent } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const { session } = await getSessionFromRequest(req);
    if (session?.userId) {
      await prisma.user.update({
        where: { id: session.userId },
        data: { tokenVersion: { increment: 1 } },
      });

      await logSecurityEvent({
        userId: session.userId,
        username: session.username,
        eventType: "LOGOUT",
        req,
        details: "Signed out; server-side tokenVersion incremented to revoke active JWT",
      });
    }
  } catch (error) {
    console.error("Logout token revocation error:", error);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
