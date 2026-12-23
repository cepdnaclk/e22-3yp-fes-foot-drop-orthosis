"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Copy,
  Cpu,
  KeyRound,
  RefreshCw,
  Search,
  Stethoscope,
  UserPlus,
  Zap,
} from "lucide-react";
import { FES_LIMITS } from "@/lib/constants";

interface DoctorOption {
  id: string;
  doctorCode: string;
  fullName: string;
  specialty: string;
  hospitalClinic: string;
  licenseNumber: string;
  username?: string;
  mustChangePassword?: boolean;
}

interface OperatorPatientRow {
  id: string;
  patientCode: string;
  fullName: string;
  age: number;
  affectedLeg: string;
  deviceSerial: string;
  bleMacAddress: string | null;
  username: string;
  mustChangePassword: boolean;
  assignedDoctor: {
    id: string;
    doctorCode: string;
    fullName: string;
  };
  initialOrderSummary: {
    createdByRole: string;
    targetCurrentMa: number;
    pulseWidthUs: number;
    frequencyHz: number;
    createdAt: string;
  } | null;
  createdAt: string;
}

interface ProvisionReceipt {
  patient: {
    patientCode: string;
    fullName: string;
    deviceSerial: string;
    username: string;
    assignedDoctor: string;
  };
  temporaryPassword: string;
  signature: string;
  clampedFields: string[];
}

interface DoctorReceipt {
  doctorCode: string;
  fullName: string;
  specialty: string;
  licenseNumber: string;
  hospitalClinic: string;
  username: string;
  temporaryPassword: string;
  recoveryKey: string;
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#";
  let out = "SX-";
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function OperatorPortal() {
  const [operatorTab, setOperatorTab] = useState<"PATIENT" | "DOCTOR">("PATIENT");
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);
  const [patients, setPatients] = useState<OperatorPatientRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingList, setLoadingList] = useState(true);

  // Register Doctor form state
  const [docFullName, setDocFullName] = useState("");
  const [docSpecialty, setDocSpecialty] = useState(
    "Neurorehabilitation & Physical Medicine"
  );
  const [docLicense, setDocLicense] = useState("");
  const [docHospital, setDocHospital] = useState(
    "StrideX Neurorehabilitation Center"
  );
  const [docUsername, setDocUsername] = useState("");
  const [docEmail, setDocEmail] = useState("");
  const [docPassword, setDocPassword] = useState(() => generateTempPassword());
  const [docSubmitting, setDocSubmitting] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docReceipt, setDocReceipt] = useState<DoctorReceipt | null>(null);
  const [docCopied, setDocCopied] = useState(false);
  const [issuedResetInfo, setIssuedResetInfo] = useState<{
    doctorName: string;
    username: string;
    licenseNumber: string;
    resetToken: string;
    expiresAt: string;
  } | null>(null);

  // Alphabetical searchable doctor dropdown state
  const [doctorSearch, setDoctorSearch] = useState("");
  const [doctorDropdownOpen, setDoctorDropdownOpen] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");

  // Form fields
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("52");
  const [affectedLeg, setAffectedLeg] = useState<"LEFT" | "RIGHT" | "BILATERAL">("RIGHT");
  const [deviceSerial, setDeviceSerial] = useState("");
  const [bleMacAddress, setBleMacAddress] = useState("");
  const [username, setUsername] = useState("");
  const [patientEmail, setPatientEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState(() => generateTempPassword());
  const [diagnosisNotes, setDiagnosisNotes] = useState("");

  // Initial starting pulse setup (OPERATOR_INITIAL)
  const [targetCurrentMa, setTargetCurrentMa] = useState<number>(FES_LIMITS.currentMa.defaultVal);
  const [pulseWidthUs, setPulseWidthUs] = useState<number>(FES_LIMITS.pulseWidthUs.defaultVal);
  const [frequencyHz, setFrequencyHz] = useState<number>(FES_LIMITS.frequencyHz.defaultVal);
  const [comfortMinMa, setComfortMinMa] = useState<number>(18);
  const [comfortMaxMa, setComfortMaxMa] = useState<number>(32);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ProvisionReceipt | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  async function loadInitialData(query = "") {
    setLoadingList(true);
    try {
      const [docRes, patRes] = await Promise.all([
        fetch("/api/doctors"),
        fetch(`/api/patients${query ? `?q=${encodeURIComponent(query)}` : ""}`),
      ]);
      if (docRes.ok) {
        const docJson = await docRes.json();
        setDoctors(docJson.doctors || []);
      }
      if (patRes.ok) {
        const patJson = await patRes.json();
        setPatients(patJson.patients || []);
      }
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  const filteredDoctors = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (d) =>
        d.fullName.toLowerCase().includes(q) ||
        d.doctorCode.toLowerCase().includes(q) ||
        d.specialty.toLowerCase().includes(q)
    );
  }, [doctors, doctorSearch]);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) || null,
    [doctors, selectedDoctorId]
  );

  async function handleRegisterDoctor(e: React.FormEvent) {
    e.preventDefault();
    setDocError(null);
    setDocReceipt(null);
    setDocSubmitting(true);
    try {
      const res = await fetch("/api/doctors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: docFullName,
          specialty: docSpecialty,
          licenseNumber: docLicense,
          hospitalClinic: docHospital,
          username: docUsername,
          email: docEmail || null,
          temporaryPassword: docPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDocError(data.error || "Failed to register doctor.");
        return;
      }

      setDocReceipt({
        ...data.doctor,
        temporaryPassword: docPassword,
      });
      setDocFullName("");
      setDocLicense("");
      setDocUsername("");
      setDocEmail("");
      setDocPassword(generateTempPassword());
      await loadInitialData(searchQuery);
    } catch {
      setDocError("Network error while registering doctor.");
    } finally {
      setDocSubmitting(false);
    }
  }

  async function handleIssueResetToken(doctorId: string) {
    setDocError(null);
    setIssuedResetInfo(null);
    const res = await fetch(`/api/doctors/${doctorId}/reset-token`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      setDocError(data.error || "Failed to generate reset token.");
      return;
    }
    setIssuedResetInfo(data);
  }

  async function handleProvision(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setReceipt(null);

    if (!selectedDoctorId) {
      setFormError("Please select the recommending clinician from the A–Z list.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          age: Number(age),
          affectedLeg,
          doctorId: selectedDoctorId,
          deviceSerial,
          bleMacAddress: bleMacAddress || null,
          username,
          email: patientEmail || null,
          temporaryPassword,
          diagnosisNotes,
          targetCurrentMa,
          pulseWidthUs,
          frequencyHz,
          comfortMinMa,
          comfortMaxMa,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to register patient.");
        return;
      }

      setReceipt({
        patient: data.patient,
        temporaryPassword,
        signature: data.initialPrescription.signature,
        clampedFields: data.initialPrescription.clampedFields || [],
      });

      // Reset form for next patient
      setFullName("");
      setDeviceSerial("");
      setBleMacAddress("");
      setUsername("");
      setPatientEmail("");
      setTemporaryPassword(generateTempPassword());
      setDiagnosisNotes("");
      await loadInitialData(searchQuery);
    } catch {
      setFormError("Network error while provisioning patient.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Onboarding & Doctor Registration Card */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-[#fcfdfe] shadow-sm">
            {/* Sub-tabs: Onboard Patient vs Register Doctor */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-100/80">
              <button
                type="button"
                onClick={() => setOperatorTab("PATIENT")}
                className={`flex items-center justify-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition sm:text-sm ${
                  operatorTab === "PATIENT"
                    ? "border-teal-700 bg-[#fcfdfe] text-teal-800"
                    : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                <span>Onboard Patient</span>
              </button>
              <button
                type="button"
                onClick={() => setOperatorTab("DOCTOR")}
                className={`flex items-center justify-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition sm:text-sm ${
                  operatorTab === "DOCTOR"
                    ? "border-slate-700 bg-[#fcfdfe] text-slate-800"
                    : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                }`}
              >
                <Stethoscope className="h-4 w-4" />
                <span>Register New Doctor</span>
              </button>
            </div>

            <div className="p-6">
              {operatorTab === "DOCTOR" ? (
                <div>
                  <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
                        <Stethoscope className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-900">
                          Register Clinician Account
                        </h2>
                        <p className="text-xs text-slate-500">
                          Creates Doctors Portal credentials &amp; adds clinician to
                          Recommending Clinician list
                        </p>
                      </div>
                    </div>
                  </div>

                  {docReceipt && (
                    <div className="mb-6 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold text-emerald-800">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            Doctor Registered: {docReceipt.fullName} (
                            {docReceipt.doctorCode})
                          </span>
                        </div>
                        <button
                          type="button"
                            onClick={() => {
                            navigator.clipboard.writeText(
                              `StrideX Doctors Portal Login\nDoctor: ${docReceipt.fullName} (${docReceipt.doctorCode})\nLicense: ${docReceipt.licenseNumber}\nUsername: ${docReceipt.username}\nDefault Password: ${docReceipt.temporaryPassword}\nPersonal Recovery Key: ${docReceipt.recoveryKey}`
                            );
                            setDocCopied(true);
                            setTimeout(() => setDocCopied(false), 2000);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{docCopied ? "Copied!" : "Copy Doctor Credentials"}</span>
                        </button>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <div>
                          Portal Username:{" "}
                          <span className="font-mono font-semibold">
                            {docReceipt.username}
                          </span>
                        </div>
                        <div>
                          Default Password:{" "}
                          <span className="font-mono font-semibold">
                            {docReceipt.temporaryPassword}
                          </span>
                        </div>
                        <div>
                          License:{" "}
                          <span className="font-mono font-semibold">
                            {docReceipt.licenseNumber}
                          </span>
                        </div>
                        <div>
                          Clinic: <span className="font-semibold">{docReceipt.hospitalClinic}</span>
                        </div>
                        <div className="sm:col-span-2">
                          Personal Recovery Key:{" "}
                          <span className="font-mono font-bold text-teal-800">
                            {docReceipt.recoveryKey}
                          </span>
                        </div>
                      </div>
                      <div className="mt-2 text-[11px] text-emerald-800">
                        The doctor will be required to change this default password on
                        first sign-in.
                      </div>
                    </div>
                  )}

                  {docError && (
                    <div className="mb-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{docError}</span>
                    </div>
                  )}

                  <form onSubmit={handleRegisterDoctor} className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Doctor Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={docFullName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDocFullName(val);
                            if (!docUsername && val.trim()) {
                              const cleaned = val
                                .replace(/^dr\.?\s+/i, "")
                                .trim()
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, ".");
                              if (cleaned) {
                                setDocUsername(`dr.${cleaned.split(".")[0]}`);
                              }
                            }
                          }}
                          placeholder="e.g., Dr. Kavitha Perera"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Medical License Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={docLicense}
                          onChange={(e) => setDocLicense(e.target.value.toUpperCase())}
                          placeholder="e.g., MED-NR-90214"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-teal-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Specialty
                        </label>
                        <input
                          type="text"
                          value={docSpecialty}
                          onChange={(e) => setDocSpecialty(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Hospital / Clinic
                        </label>
                        <input
                          type="text"
                          value={docHospital}
                          onChange={(e) => setDocHospital(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Login Username *
                        </label>
                        <input
                          type="text"
                          required
                          value={docUsername}
                          onChange={(e) => setDocUsername(e.target.value.toLowerCase())}
                          placeholder="e.g., dr.kavitha"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-teal-600"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Recovery Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={docEmail}
                          onChange={(e) => setDocEmail(e.target.value.toLowerCase())}
                          placeholder="doctor@clinic.org"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Initial Password *
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            required
                            minLength={6}
                            value={docPassword}
                            onChange={(e) => setDocPassword(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-teal-600"
                          />
                          <button
                            type="button"
                            onClick={() => setDocPassword(generateTempPassword())}
                            title="Generate random password"
                            className="rounded-lg border border-slate-300 px-3 text-slate-600 hover:bg-slate-50"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={docSubmitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
                    >
                      <Stethoscope className="h-4 w-4" />
                      <span>
                        {docSubmitting
                          ? "Creating Doctor Account..."
                          : "Register Doctor & Enable Portal Access"}
                      </span>
                    </button>
                  </form>

                  {/* Registered Doctors & Operator-Assisted Password Recovery Token */}
                  <div className="mt-6 border-t border-slate-200 pt-5">
                    <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Registered Clinicians &amp; Password Recovery Assistance
                    </h3>

                    {issuedResetInfo && (
                      <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                        <div className="font-bold">
                          15-Min Single-Use Reset Token for {issuedResetInfo.doctorName}
                        </div>
                        <div className="mt-1 font-mono">
                          Token: <strong>{issuedResetInfo.resetToken}</strong> | License:{" "}
                          <strong>{issuedResetInfo.licenseNumber}</strong>
                        </div>
                        <div className="mt-0.5 text-[11px] text-amber-800">
                          Doctor enters this on the Login screen under &quot;Forgot password?
                          Recover account&quot;. Expires{" "}
                          {new Date(issuedResetInfo.expiresAt).toLocaleTimeString()}.
                        </div>
                      </div>
                    )}

                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {doctors.map((d) => (
                        <div
                          key={d.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {d.fullName}{" "}
                              <span className="font-mono text-[11px] text-slate-500">
                                ({d.doctorCode})
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {d.username || "—"} • {d.licenseNumber}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleIssueResetToken(d.id)}
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Issue 15m Reset Token
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800">
                    Patient Registration &amp; Initial Pulse Setup
                  </h2>
                  <p className="text-xs text-slate-500">
                    Synced automatically with the StrideX Patient Mobile App
                  </p>
                </div>
              </div>
            </div>

            {receipt && (
              <div className="mb-6 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      Patient Onboarded: {receipt.patient.fullName} (
                      {receipt.patient.patientCode})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `StrideX Mobile Login\nPatient ID: ${receipt.patient.patientCode}\nUsername: ${receipt.patient.username}\nTemporary Password: ${receipt.temporaryPassword}\nDevice Serial: ${receipt.patient.deviceSerial}`
                      );
                      setCopiedMsg(true);
                      setTimeout(() => setCopiedMsg(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedMsg ? "Copied!" : "Copy Mobile Credentials"}</span>
                  </button>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    Mobile Username:{" "}
                    <span className="font-mono font-semibold">
                      {receipt.patient.username}
                    </span>
                  </div>
                  <div>
                    Temporary Password:{" "}
                    <span className="font-mono font-semibold">
                      {receipt.temporaryPassword}
                    </span>
                  </div>
                  <div>
                    Bound Device:{" "}
                    <span className="font-mono font-semibold">
                      {receipt.patient.deviceSerial}
                    </span>
                  </div>
                  <div>
                    Assigned Doctor:{" "}
                    <span className="font-semibold">
                      {receipt.patient.assignedDoctor}
                    </span>
                  </div>
                </div>
                <div className="mt-2 font-mono text-[11px] text-emerald-700">
                  HMAC-SHA256 Signed: {receipt.signature.slice(0, 36)}...
                  {receipt.clampedFields.length > 0 &&
                    ` | Server clamped: ${receipt.clampedFields.join(", ")}`}
                </div>
              </div>
            )}

            {formError && (
              <div className="mb-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleProvision} className="space-y-6">
              {/* Section 1: Patient & Hardware Binding */}
              <div>
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <Cpu className="h-3.5 w-3.5 text-teal-700" />
                  <span>1. Patient Profile, Clinician Assignment &amp; Hardware</span>
                </h3>
                <div className="grid gap-4 sm:grid-cols-6">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFullName(val);
                        if (!username && val.trim()) {
                          const slug = val
                            .trim()
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, ".")
                            .replace(/^\.+|\.+$/g, "");
                          setUsername(`patient.${slug.split(".")[0] || "user"}`);
                        }
                      }}
                      placeholder="e.g., Vikram Rao"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Age *
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={110}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Affected Leg *
                    </label>
                    <select
                      value={affectedLeg}
                      onChange={(e) =>
                        setAffectedLeg(e.target.value as "LEFT" | "RIGHT" | "BILATERAL")
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600"
                    >
                      <option value="RIGHT">Right Leg</option>
                      <option value="LEFT">Left Leg</option>
                      <option value="BILATERAL">Bilateral</option>
                    </select>
                  </div>

                  {/* Searchable Alphabetical Doctor Dropdown A-Z */}
                  <div className="relative sm:col-span-6">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Recommending Clinician
                    </label>
                    <button
                      type="button"
                      onClick={() => setDoctorDropdownOpen((o) => !o)}
                      className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm transition hover:border-teal-500"
                    >
                      {selectedDoctor ? (
                        <div>
                          <span className="font-semibold text-slate-900">
                            {selectedDoctor.fullName}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">
                            ({selectedDoctor.doctorCode} • {selectedDoctor.specialty})
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">
                          Select Recommending Clinician
                        </span>
                      )}
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    </button>

                    {doctorDropdownOpen && (
                      <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-xl">
                        <div className="border-b border-slate-100 p-2">
                          <div className="relative">
                            <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                            <input
                              type="text"
                              value={doctorSearch}
                              onChange={(e) => setDoctorSearch(e.target.value)}
                              placeholder="Search clinician..."
                              className="w-full rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-teal-600"
                              autoFocus
                            />
                          </div>
                        </div>
                        <div className="max-h-52 overflow-y-auto p-1">
                          {loadingList && doctors.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-slate-400">
                              Loading clinicians...
                            </div>
                          ) : filteredDoctors.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-slate-400">
                              No matching clinicians found.
                            </div>
                          ) : (
                            filteredDoctors.map((doc) => (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => {
                                  setSelectedDoctorId(doc.id);
                                  setDoctorDropdownOpen(false);
                                  setDoctorSearch("");
                                }}
                                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${selectedDoctorId === doc.id
                                    ? "bg-teal-50 text-teal-900"
                                    : "hover:bg-slate-50"
                                  }`}
                              >
                                <div>
                                  <div className="font-semibold text-slate-900">
                                    {doc.fullName}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {doc.specialty} — {doc.hospitalClinic}
                                  </div>
                                </div>
                                <span className="font-mono text-[11px] font-medium text-slate-500">
                                  {doc.doctorCode}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      StrideX Hardware Serial ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={deviceSerial}
                      onChange={(e) => setDeviceSerial(e.target.value.toUpperCase())}
                      placeholder="e.g., SX-ESP32-1204"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-teal-600"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      BLE MAC Address (Optional)
                    </label>
                    <input
                      type="text"
                      value={bleMacAddress}
                      onChange={(e) => setBleMacAddress(e.target.value.toUpperCase())}
                      placeholder="e.g., A4:CF:12:98:11:02"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-teal-600"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Mobile App Credentials */}
              <div className="border-t border-slate-100 pt-5">
                <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
                  <KeyRound className="h-3.5 w-3.5 text-teal-700" />
                  <span>2. Patient Mobile App Credentials</span>
                </h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Initial Username *
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase())}
                      placeholder="e.g., patient.vikram"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Recovery Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={patientEmail}
                      onChange={(e) => setPatientEmail(e.target.value.toLowerCase())}
                      placeholder="patient@email.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Temporary Password *
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        minLength={6}
                        value={temporaryPassword}
                        onChange={(e) => setTemporaryPassword(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-teal-600"
                      />
                      <button
                        type="button"
                        onClick={() => setTemporaryPassword(generateTempPassword())}
                        title="Generate random temporary password"
                        className="rounded-lg border border-slate-300 px-2.5 text-slate-600 hover:bg-slate-50"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 3: Initial Starting Pulse Setup */}
              <div className="border-t border-slate-100 pt-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
                    <Zap className="h-3.5 w-3.5 text-teal-700" />
                    <span>3. Doctor-Ordered Initial Starting Pulse</span>
                  </h3>
                </div>

                <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                      <span>Current (10–60 mA)</span>
                      <span className="font-mono text-teal-700">{targetCurrentMa} mA</span>
                    </label>
                    <input
                      type="range"
                      min={FES_LIMITS.currentMa.min}
                      max={FES_LIMITS.currentMa.max}
                      value={targetCurrentMa}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setTargetCurrentMa(v);
                        if (comfortMinMa > v) setComfortMinMa(v);
                        if (comfortMaxMa < v) setComfortMaxMa(v);
                      }}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                      <span>Pulse Width (100–450 µs)</span>
                      <span className="font-mono text-teal-700">{pulseWidthUs} µs</span>
                    </label>
                    <input
                      type="range"
                      min={FES_LIMITS.pulseWidthUs.min}
                      max={FES_LIMITS.pulseWidthUs.max}
                      step={5}
                      value={pulseWidthUs}
                      onChange={(e) => setPulseWidthUs(Number(e.target.value))}
                      className="w-full"
                    />
                    <div className="text-[10px] text-emerald-700">
                      Smooth band: 120–220 µs
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                      <span>Frequency (15–50 Hz)</span>
                      <span className="font-mono text-teal-700">{frequencyHz} Hz</span>
                    </label>
                    <input
                      type="range"
                      min={FES_LIMITS.frequencyHz.min}
                      max={FES_LIMITS.frequencyHz.max}
                      value={frequencyHz}
                      onChange={(e) => setFrequencyHz(Number(e.target.value))}
                      className="w-full"
                    />
                    <div className="text-[10px] text-emerald-700">
                      Smooth band: 25–35 Hz
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Comfort Min (mA)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={targetCurrentMa}
                      value={comfortMinMa}
                      onChange={(e) => setComfortMinMa(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Comfort Max (mA)
                    </label>
                    <input
                      type="number"
                      min={targetCurrentMa}
                      max={60}
                      value={comfortMaxMa}
                      onChange={(e) => setComfortMaxMa(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Written Order Note
                    </label>
                    <input
                      type="text"
                      value={diagnosisNotes}
                      onChange={(e) => setDiagnosisNotes(e.target.value)}
                      placeholder="Doctor written referral note..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                <span>{submitting ? "Registering..." : "Register Patient"}</span>
              </button>
            </form>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Administrative Patient Registry (No Clinical Analytics / No Rx Edit) */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-[#fcfdfe] p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Onboarded Patient Registry
                </h2>
                <p className="text-xs text-slate-500">
                  Administrative hardware &amp; credential status only
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                {patients.length} Total
              </span>
            </div>

            <div className="relative mb-4">
              <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  loadInitialData(e.target.value);
                }}
                placeholder="Search by Patient ID, Name, or Device Serial..."
                className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-teal-600"
              />
            </div>

            <div className="max-h-[640px] space-y-3 overflow-y-auto pr-1">
              {loadingList ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading registry from PostgreSQL...
                </div>
              ) : patients.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No onboarded patients match your filter.
                </div>
              ) : (
                patients.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-teal-700">
                            {p.patientCode}
                          </span>
                          <span className="font-bold text-slate-900">
                            {p.fullName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {p.age} yrs • {p.affectedLeg} Leg • Assigned:{" "}
                          <span className="font-medium text-slate-700">
                            {p.assignedDoctor.fullName}
                          </span>
                        </div>
                      </div>
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                        {p.deviceSerial}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                      <span>
                        Mobile ID:{" "}
                        <code className="font-mono font-semibold text-slate-800">
                          {p.username}
                        </code>
                        {p.mustChangePassword && (
                          <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            Temp Password Active
                          </span>
                        )}
                      </span>
                      {p.initialOrderSummary && (
                        <span className="font-mono text-[11px] text-slate-500">
                          Init: {p.initialOrderSummary.targetCurrentMa}mA /{" "}
                          {p.initialOrderSummary.pulseWidthUs}µs /{" "}
                          {p.initialOrderSummary.frequencyHz}Hz
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
