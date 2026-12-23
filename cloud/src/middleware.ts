import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE_NAME, verifySessionToken } from "@/lib/jwt";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/doctor") || pathname.startsWith("/operator")) {
    const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
    const session = token ? await verifySessionToken(token) : null;

    if (!session) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (pathname.startsWith("/doctor") && session.role !== "DOCTOR") {
      return NextResponse.redirect(
        new URL(session.role === "OPERATOR" ? "/operator" : "/login", req.url)
      );
    }

    if (pathname.startsWith("/operator") && session.role !== "OPERATOR") {
      return NextResponse.redirect(
        new URL(session.role === "DOCTOR" ? "/doctor" : "/login", req.url)
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/doctor/:path*", "/operator/:path*"],
};
