"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Database,
  KeyRound,
  LogOut,
  ShieldCheck,
  Stethoscope,
  UserCog,
} from "lucide-react";
import { AccountSecurityModal } from "./AccountSecurityModal";

interface PortalHeaderProps {
  role: "DOCTOR" | "OPERATOR";
  fullName: string;
  username: string;
  email?: string | null;
  mustChangePassword?: boolean;
  subtitle?: string;
}

export function PortalHeader({
  role,
  fullName,
  username,
  email,
  mustChangePassword = false,
  subtitle,
}: PortalHeaderProps) {
  const router = useRouter();
  const [switching, setSwitching] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(mustChangePassword);

  async function handleLogout(targetTab?: "doctor" | "operator") {
    setSwitching(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(targetTab ? `/login?tab=${targetTab}` : "/login");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-[#fcfdfe]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-800">
                  StrideX Smart FES
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
                    role === "DOCTOR"
                      ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                      : "bg-slate-100 text-slate-700 ring-1 ring-slate-300"
                  }`}
                >
                  {role === "DOCTOR" ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : (
                    <UserCog className="h-3 w-3" />
                  )}
                  {role === "DOCTOR" ? "Clinician Workspace" : "Operator Onboarding"}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {subtitle ||
                  "Remote Gait Diagnostics, OTA Biphasic Prescription Control & Mobile BLE Sync"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* Separate Doctors & Operator Role Tabs */}
            <div className="hidden items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 sm:flex">
              <button
                type="button"
                disabled={role === "DOCTOR" || switching}
                onClick={() => handleLogout("doctor")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  role === "DOCTOR"
                    ? "bg-white text-teal-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Stethoscope className="h-3.5 w-3.5" />
                <span>Doctors</span>
              </button>
              <button
                type="button"
                disabled={role === "OPERATOR" || switching}
                onClick={() => handleLogout("operator")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  role === "OPERATOR"
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserCog className="h-3.5 w-3.5" />
                <span>Operator</span>
              </button>
            </div>

            <div className="hidden items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 xl:flex">
              <Database className="h-3.5 w-3.5" />
              <span>Encrypted DB Sync Active</span>
            </div>

            <div className="hidden text-right md:block">
              <div className="text-sm font-semibold text-slate-800">{fullName}</div>
              <div className="text-[11px] text-slate-500">
                <span className="font-mono font-medium">{username}</span> • {role}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSecurityOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              title="Change username, password, or recovery key"
            >
              <KeyRound className="h-3.5 w-3.5 text-teal-600" />
              <span className="hidden sm:inline">Account &amp; Security</span>
            </button>

            <button
              type="button"
              disabled={switching}
              onClick={() => handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <AccountSecurityModal
        open={securityOpen}
        forced={mustChangePassword}
        currentUsername={username}
        currentEmail={email}
        onClose={() => setSecurityOpen(false)}
      />
    </>
  );
}
