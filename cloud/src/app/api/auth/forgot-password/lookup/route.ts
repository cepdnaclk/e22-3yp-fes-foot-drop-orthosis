import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/auto-seed";
import { maskEmail, verifySameOrigin } from "@/lib/security";

/**
 * Looks up a user by username + role and returns ONLY a half-masked email
 * for confirmation before dispatching the recovery email.
 */
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const role = String(body?.role || "DOCTOR").toUpperCase();

    if (!username) {
      return NextResponse.json(
        { error: "Please enter your username first." },
        { status: 400 }
      );
    }

    if (role !== "DOCTOR" && role !== "OPERATOR") {
      return NextResponse.json({ error: "Invalid portal role." }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: {
        username,
        role,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        {
          error: `No active ${role.toLowerCase()} account found with username "${username}".`,
        },
        { status: 404 }
      );
    }

    if (!user.email) {
      return NextResponse.json(
        {
          hasEmail: false,
          error:
            "This account does not have a recovery email registered. Please use Recovery Key / Operator Reset Token.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      hasEmail: true,
      maskedEmail: maskEmail(user.email),
    });
  } catch (error) {
    console.error("Forgot password lookup error:", error);
    return NextResponse.json(
      { error: "Failed to look up account recovery email." },
      { status: 500 }
    );
  }
}
