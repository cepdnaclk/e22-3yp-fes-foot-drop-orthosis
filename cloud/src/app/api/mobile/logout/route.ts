import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";
import { logSecurityEvent } from "@/lib/security";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * Revokes the patient's active Mobile App JWT on the server immediately
 * by incrementing tokenVersion in PostgreSQL.
 */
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
        details: "Mobile patient signed out; tokenVersion incremented to revoke JWT",
      });
    }
  } catch (error) {
    console.error("Mobile logout token revocation error:", error);
  }

  return NextResponse.json({ ok: true });
}
