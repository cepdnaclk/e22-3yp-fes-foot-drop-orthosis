import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth";
import { PortalHeader } from "@/components/PortalHeader";
import { DoctorWorkspace } from "@/components/DoctorWorkspace";

export const dynamic = "force-dynamic";

export default async function DoctorPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  if (session.role !== "DOCTOR") redirect("/operator");

  return (
    <div className="min-h-screen bg-[#eef2f6]">
      <PortalHeader
        role="DOCTOR"
        fullName={session.fullName}
        username={session.username}
        email={session.email}
        mustChangePassword={Boolean(session.mustChangePassword)}
        subtitle="Assigned Patient Gait Recovery, Biphasic FES Prescription Control & Rehab Planning"
      />
      <DoctorWorkspace />
    </div>
  );
}
