import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { maskEmail } from "@/lib/security";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

/**
 * Looks up an active Patient by username and returns ONLY their half-starred
 * masked email for the Mobile App's Forgot Password confirmation popup.
 */
export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();

    if (!username) {
      return NextResponse.json(
        { error: "Please enter your username first." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        username,
        role: "PATIENT",
        isActive: true,
      },
      select: {
        id: true,
        email: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: `No active patient account found with username "${username}".` },
        { status: 404 }
      );
    }

    if (!user.email) {
      return NextResponse.json(
        {
          hasEmail: false,
          error:
            "No recovery email is registered on this account. Please contact your Clinic Operator.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      hasEmail: true,
      maskedEmail: maskEmail(user.email),
    });
  } catch (error) {
    console.error("Mobile forgot-password lookup error:", error);
    return NextResponse.json(
      { error: "Failed to look up patient recovery email." },
      { status: 500 }
    );
  }
}
