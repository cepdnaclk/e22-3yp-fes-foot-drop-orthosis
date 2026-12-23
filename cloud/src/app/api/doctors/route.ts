import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { requireApiRole } from "@/lib/auth";
import { generateRecoveryKey } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireApiRole(req, ["OPERATOR", "DOCTOR"]);
  if (!guard.ok) return guard.response;

  await ensureDatabaseSeeded();

  const doctors = await prisma.doctor.findMany({
    orderBy: { fullName: "asc" },
    select: {
      id: true,
      doctorCode: true,
      fullName: true,
      specialty: true,
      hospitalClinic: true,
      licenseNumber: true,
      user: {
        select: {
          username: true,
          mustChangePassword: true,
        },
      },
    },
  });

  // Sort strictly alphabetically A-Z ignoring "Dr. " prefix for intuitive clinician lookup
  const sorted = [...doctors].sort((a, b) => {
    const cleanA = a.fullName.replace(/^Dr\.?\s+/i, "").toLowerCase();
    const cleanB = b.fullName.replace(/^Dr\.?\s+/i, "").toLowerCase();
    return cleanA.localeCompare(cleanB);
  });

  return NextResponse.json({
    doctors: sorted.map((d) => ({
      id: d.id,
      doctorCode: d.doctorCode,
      fullName: d.fullName,
      specialty: d.specialty,
      hospitalClinic: d.hospitalClinic,
      licenseNumber: d.licenseNumber,
      username: d.user.username,
      mustChangePassword: d.user.mustChangePassword,
    })),
  });
}

export async function POST(req: NextRequest) {
  // RBAC: Only OPERATOR can create new Doctor credentials (Doctors cannot create/modify other users' credentials)
  const guard = await requireApiRole(req, ["OPERATOR"]);
  if (!guard.ok) return guard.response;

  await ensureDatabaseSeeded();

  try {
    const body = await req.json();
    const fullName = String(body?.fullName || "").trim();
    const specialty = String(
      body?.specialty || "Neurorehabilitation & Physical Medicine"
    ).trim();
    const licenseNumber = String(body?.licenseNumber || "").trim().toUpperCase();
    const hospitalClinic = String(
      body?.hospitalClinic || "StrideX Neurorehabilitation Center"
    ).trim();
    const username = String(body?.username || "").trim();
    const email = body?.email ? String(body.email).trim().toLowerCase() : null;
    const temporaryPassword = String(body?.temporaryPassword || "");

    if (!fullName || !licenseNumber || !username || temporaryPassword.length < 6) {
      return NextResponse.json(
        {
          error:
            "Doctor full name, medical license number, username, and initial password (min 6 chars) are required.",
        },
        { status: 400 }
      );
    }

    const [existingUsername, existingLicense, existingEmail] = await Promise.all([
      prisma.user.findFirst({
        where: { username: { equals: username, mode: "insensitive" } },
      }),
      prisma.doctor.findUnique({ where: { licenseNumber } }),
      email ? prisma.user.findUnique({ where: { email } }) : Promise.resolve(null),
    ]);

    if (existingUsername) {
      return NextResponse.json(
        { error: `Username "${username}" is already in use.` },
        { status: 409 }
      );
    }
    if (existingLicense) {
      return NextResponse.json(
        { error: `Medical license "${licenseNumber}" is already registered.` },
        { status: 409 }
      );
    }
    if (existingEmail) {
      return NextResponse.json(
        { error: `Email "${email}" is already in use.` },
        { status: 409 }
      );
    }

    const recoveryKey = generateRecoveryKey();
    const [passwordHash, recoveryKeyHash] = await Promise.all([
      bcrypt.hash(temporaryPassword, 12),
      bcrypt.hash(recoveryKey, 10),
    ]);

    const created = await prisma.$transaction(async (tx) => {
      const doctorCount = await tx.doctor.count();
      const doctorCode = `DOC-${String(doctorCount + 1).padStart(3, "0")}`;

      const user = await tx.user.create({
        data: {
          username,
          email,
          passwordHash,
          recoveryKeyHash,
          role: "DOCTOR",
          fullName,
          // Force Doctor to change default password on first sign-in
          mustChangePassword: true,
        },
      });

      const doctor = await tx.doctor.create({
        data: {
          doctorCode,
          userId: user.id,
          fullName,
          specialty,
          licenseNumber,
          hospitalClinic,
        },
      });

      return { user, doctor };
    });

    return NextResponse.json(
      {
        message:
          "Doctor account created. Doctor will be prompted to set a personal password on first login.",
        doctor: {
          id: created.doctor.id,
          doctorCode: created.doctor.doctorCode,
          fullName: created.doctor.fullName,
          specialty: created.doctor.specialty,
          licenseNumber: created.doctor.licenseNumber,
          hospitalClinic: created.doctor.hospitalClinic,
          username: created.user.username,
          recoveryKey,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create doctor error:", error);
    return NextResponse.json(
      { error: "Failed to register new doctor." },
      { status: 500 }
    );
  }
}
