"use client";

import { useState } from "react";
import { CheckCircle2, Lock, ShieldCheck, Sliders, Zap } from "lucide-react";
import { FES_LIMITS, HARDWARE_SPEC } from "@/lib/constants";

export interface PrescriptionItem {
  id: string;
  version: number;
  isActive: boolean;
  targetCurrentMa: number;
  pulseWidthUs: number;
  frequencyHz: number;
  comfortMinMa: number;
  comfortMaxMa: number;
  createdByRole: string;
  clinicalNote: string | null;
  signature: string;
  signatureValid?: boolean;
  syncedToMobile: boolean;
  syncedAt: string | null;
  signedAt: string;
  prescribedByDoctor: {
    id: string;
    fullName: string;
    doctorCode: string;
  };
}

interface PrescriptionEditorProps {
  patientId: string;
  activePrescription: PrescriptionItem | null;
  onUpdated: () => Promise<void>;
}

export function PrescriptionEditor({
  patientId,
  activePrescription,
  onUpdated,
}: PrescriptionEditorProps) {
  const [targetCurrentMa, setTargetCurrentMa] = useState(
    activePrescription?.targetCurrentMa ?? FES_LIMITS.currentMa.defaultVal
  );
  const [clinicalNote, setClinicalNote] = useState(
    activePrescription?.clinicalNote ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/patients/${patientId}/prescriptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetCurrentMa,
          clinicalNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to update." });
        return;
      }
      setFeedback({ type: "ok", text: data.message });
      await onUpdated();
    } catch {
      setFeedback({ type: "err", text: "Network error saving prescription." });
    } finally {
      setSaving(false);
    }
  }

  // Estimated peak voltage across 2 kOhm skin impedance model (V = I * Z)
  const estVpeak = ((targetCurrentMa / 1000) * HARDWARE_SPEC.skinImpedanceModelOhm).toFixed(1);

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* Left: Parameter Sliders */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Sliders className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Over-the-Air FES Stimulation Prescription
              </h3>
              <p className="text-xs text-slate-500">
                Server-clamped medical bounds • Cryptographically signed &amp; synced to
                Mobile BLE
              </p>
            </div>
          </div>

          {activePrescription && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              v{activePrescription.version} • {activePrescription.createdByRole}
            </span>
          )}
        </div>

        {feedback && (
          <div
            className={`mb-5 flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              feedback.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="space-y-6">
          {/* Target Current */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-800">
                  Target Current Intensity (10–60 mA)
                </div>
                <div className="text-[11px] text-slate-500">
                  Controls motor recruitment amplitude across peroneal nerve
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={10}
                  max={60}
                  value={targetCurrentMa}
                  onChange={(e) => setTargetCurrentMa(Number(e.target.value))}
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-right font-mono text-sm font-bold text-teal-700"
                />
                <span className="text-xs font-semibold text-slate-600">mA</span>
              </div>
            </div>
            <input
              type="range"
              min={10}
              max={60}
              value={targetCurrentMa}
              onChange={(e) => setTargetCurrentMa(Number(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Clinical Rationale / Adjustment Note
            </label>
            <input
              type="text"
              value={clinicalNote}
              onChange={(e) => setClinicalNote(e.target.value)}
              placeholder="e.g., Tapered current by 2 mA following improved 5-min baseline dorsiflexion"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>
              {saving
                ? "Clamping, Signing & Pushing to DB..."
                : "Sign & Publish Prescription Update (OTA)"}
            </span>
          </button>
        </div>
      </form>

      {/* Right: Biphasic Charge-Balanced Trapezoidal Waveform Preview & Signature Card */}
      <div className="space-y-6 xl:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-slate-100 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-teal-300">
              <Zap className="h-4 w-4" />
              <span>Biphasic Charge-Balanced Trapezoidal Pulse</span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">OPA452 / AD620</span>
          </div>

          {/* SVG Biphasic Charge-Balanced Trapezoidal Waveform */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
            <svg viewBox="0 0 360 150" className="w-full">
              {/* Grid lines */}
              <line x1="15" y1="75" x2="345" y2="75" stroke="#334155" strokeDasharray="3 3" />
              <line x1="15" y1="25" x2="345" y2="25" stroke="#1e293b" />
              <line x1="15" y1="125" x2="345" y2="125" stroke="#1e293b" />
              {/* Labels */}
              <text x="8" y="28" fill="#94a3b8" fontSize="9">
                +{targetCurrentMa}mA
              </text>
              <text x="8" y="130" fill="#94a3b8" fontSize="9">
                -{targetCurrentMa}mA
              </text>
              <text x="155" y="144" fill="#64748b" fontSize="9">
                Angle-Triggered Biphasic Pulse
              </text>

              {/* First Biphasic Trapezoidal Pulse */}
              {(() => {
                const ampY = Math.min(46, Math.max(14, (targetCurrentMa / 60) * 46));
                const pwW = 40;
                const ramp = 10;
                const x0 = 55;
                const x1 = x0 + ramp;
                const x2 = x1 + pwW * 0.5;
                const x3 = x2 + ramp;
                const x4 = x3 + 8;
                const x5 = x4 + ramp;
                const x6 = x5 + pwW * 0.5;
                const x7 = x6 + ramp;
                const pts = `20,75 ${x0},75 ${x1},${75 - ampY} ${x2},${75 - ampY} ${x3},75 ${x4},75 ${x5},${75 + ampY} ${x6},${75 + ampY} ${x7},75 340,75`;
                return (
                  <polyline
                    fill="none"
                    stroke="#2dd4bf"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    points={pts}
                  />
                );
              })()}
            </svg>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg bg-slate-800/80 p-3">
              <div className="text-[11px] text-slate-400">Est. Peak across 2 kΩ Skin</div>
              <div className="mt-1 font-mono text-base font-bold text-white">
                ±{estVpeak} V
              </div>
              <div className="text-[10px] text-slate-400">70 Vpp max circuit headroom</div>
            </div>
            <div className="rounded-lg bg-slate-800/80 p-3">
              <div className="text-[11px] text-slate-400">Net DC Charge Balance</div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-400">
                0.00 µC (Safe)
              </div>
              <div className="text-[10px] text-slate-400">Prevents tissue electrolysis</div>
            </div>
          </div>
        </div>

        {/* Active Cryptographic Signature Status */}
        {activePrescription && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              Active Prescription Security &amp; BLE Sync
            </h4>
            <div className="mt-3 space-y-2 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">HMAC-SHA256 Signature</span>
                <span
                  className={`font-semibold ${
                    activePrescription.signatureValid
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {activePrescription.signatureValid ? "Verified Authentic" : "Invalid"}
                </span>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 font-mono text-[11px] break-all text-slate-600">
                {activePrescription.signature}
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-slate-500">Patient Mobile App Sync</span>
                <span
                  className={`font-semibold ${
                    activePrescription.syncedToMobile
                      ? "text-teal-700"
                      : "text-amber-700"
                  }`}
                >
                  {activePrescription.syncedToMobile
                    ? `Synced (${activePrescription.syncedAt ? new Date(activePrescription.syncedAt).toLocaleString() : "Done"})`
                    : "Pending next Mobile BLE fetch"}
                </span>
              </div>
              {activePrescription.clinicalNote && (
                <div className="border-t border-slate-100 pt-2">
                  <div className="mb-1 text-slate-500">
                    Current Clinical Note / Solution
                  </div>
                  <div className="rounded-lg bg-teal-50/70 p-2 text-xs text-teal-900">
                    {activePrescription.clinicalNote}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
