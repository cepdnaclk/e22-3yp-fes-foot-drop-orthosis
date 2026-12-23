import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth";
import { PortalHeader } from "@/components/PortalHeader";
import { OperatorPortal } from "@/components/OperatorPortal";

export const dynamic = "force-dynamic";

export default async function OperatorPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role !== "OPERATOR") redirect("/doctor");

  return (
    <div className="min-h-screen bg-[#eef2f6]">
      <PortalHeader
        role="OPERATOR"
        fullName={session.fullName}
        username={session.username}
        email={session.email}
        mustChangePassword={Boolean(session.mustChangePassword)}
        subtitle="Administrative Patient Onboarding, Hardware Binding & Initial Pulse Setup"
      />
      <OperatorPortal />
    </div>
  );
}
