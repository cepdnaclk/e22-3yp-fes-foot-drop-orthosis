import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSessionFromCookies();

  if (session?.role === "DOCTOR") {
    redirect("/doctor");
  }
  if (session?.role === "OPERATOR") {
    redirect("/operator");
  }

  redirect("/login");
}
