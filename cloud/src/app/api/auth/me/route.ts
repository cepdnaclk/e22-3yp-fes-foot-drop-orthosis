import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { session } = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      isActive: true,
      tokenVersion: true,
      username: true,
      fullName: true,
      email: true,
      mustChangePassword: true,
      recoveryKeyHash: true,
    },
  });

  if (!dbUser || !dbUser.isActive || (session.tokenVersion && dbUser.tokenVersion !== session.tokenVersion)) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  let doctorProfile = null;
  if (session.doctorId) {
    const rawDoctor = await prisma.doctor.findUnique({
      where: { id: session.doctorId },
      select: {
        id: true,
        doctorCode: true,
        specialty: true,
        hospitalClinic: true,
        licenseNumber: true,
      },
    });
    if (rawDoctor) {
      doctorProfile = {
        ...rawDoctor,
        fullName: dbUser.fullName,
      };
    }
  }

  return NextResponse.json({
    user: {
      ...session,
      username: dbUser.username,
      fullName: dbUser.fullName,
      email: dbUser.email,
      mustChangePassword: dbUser.mustChangePassword,
      hasRecoveryKey: Boolean(dbUser.recoveryKeyHash),
    },
    doctorProfile,
  });
}
