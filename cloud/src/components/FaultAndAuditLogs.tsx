"use client";

import { AlertTriangle, CheckCircle2, FileKey2, History } from "lucide-react";
import type { GaitSessionItem } from "./GaitAnalyticsCharts";

export interface FaultLogItem {
  id: string;
  faultType: string;
  severity: string;
  impedanceOhm: number | null;
  message: string;
  occurredAt: string;
  resolved: boolean;
}

export interface AuditLogItem {
  id: string;
  actorRole: string;
  action: string;
  previousValues: Record<string, unknown> | null;
  newValues: Record<string, unknown>;
  clampedFields: string[];
  signature: string;
  createdAt: string;
  actor: {
    fullName: string;
    username: string;
    role: string;
  };
}

interface FaultAndAuditLogsProps {
  patientId: string;
  sessions: GaitSessionItem[];
  faultLogs: FaultLogItem[];
  auditLogs: AuditLogItem[];
  onUpdated: () => Promise<void>;
}

export function FaultAndAuditLogs({
  patientId,
  sessions,
  faultLogs,
  auditLogs,
  onUpdated,
}: FaultAndAuditLogsProps) {
  async function resolveFault(faultId: string) {
    await fetch(`/api/patients/${patientId}/faults`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ faultId, resolved: true }),
    });
    await onUpdated();
  }

  return (
    <div className="space-y-6">
      {/* Delivered Stimulation & Fatigue Telemetry Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-slate-900">
            Delivered Stimulation Telemetry &amp; Muscle Fatigue History
          </h3>
          <p className="text-xs text-slate-500">
            Recorded directly from the ESP32 OPA452 circuit via Patient Mobile BLE link
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Session</th>
                <th className="py-2 pr-3 font-semibold">Date</th>
                <th className="py-2 pr-3 font-semibold">Mode</th>
                <th className="py-2 pr-3 font-semibold">Delivered mA</th>
                <th className="py-2 pr-3 font-semibold">Pulse Width</th>
                <th className="py-2 pr-3 font-semibold">Frequency</th>
                <th className="py-2 pr-3 font-semibold">Fatigue Drop</th>
                <th className="py-2 font-semibold">Skin Impedance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...sessions].reverse().map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">
                    #{s.sessionNumber} (W{s.weekNumber})
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    {new Date(s.recordedAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        s.isBaselineUnassisted
                          ? "bg-slate-100 text-slate-700"
                          : "bg-teal-50 text-teal-700"
                      }`}
                    >
                      {s.isBaselineUnassisted ? "5m Unassisted" : "FES Active"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">
                    {s.deliveredCurrentMa} mA
                  </td>
                  <td className="py-2.5 pr-3 font-mono">{s.deliveredPulseWidthUs} µs</td>
                  <td className="py-2.5 pr-3 font-mono">{s.deliveredFrequencyHz} Hz</td>
                  <td className="py-2.5 pr-3 font-mono text-amber-700">
                    -{s.muscleFatigueDropPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 font-mono text-slate-700">
                    {s.avgSkinImpedanceOhm} Ω
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fault Logs + Immutable Audit Logs */}
      <div className="grid gap-6 xl:grid-cols-2">
        {/* Fault Logs */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                High-Impedance, Loose-Strap &amp; Fatigue Fault Alerts
              </h3>
              <p className="text-xs text-slate-500">
                Safety telemetry alerts captured on-device during walking sessions
              </p>
            </div>
          </div>

          {faultLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
              No hardware or electrode fault alerts recorded.
            </div>
          ) : (
            <div className="space-y-3">
              {faultLogs.map((f) => (
                <div
                  key={f.id}
                  className={`rounded-xl border p-3.5 text-xs ${
                    f.resolved
                      ? "border-slate-200 bg-slate-50/50"
                      : "border-amber-300 bg-amber-50/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">
                        {f.faultType}
                      </span>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                        {f.severity}
                      </span>
                      {f.impedanceOhm && (
                        <span className="font-mono text-[11px] text-rose-700">
                          {f.impedanceOhm} Ω
                        </span>
                      )}
                    </div>
                    {f.resolved ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Resolved
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => resolveFault(f.id)}
                        className="rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-slate-700">{f.message}</p>
                  <div className="mt-1.5 text-[10px] text-slate-400">
                    {new Date(f.occurredAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Immutable Prescription Audit Log */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-4 w-4 text-teal-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Immutable Prescription Audit Trail
              </h3>
              <p className="text-xs text-slate-500">
                Append-only traceability distinguishing OPERATOR_INITIAL vs DOCTOR edits
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        log.actorRole === "DOCTOR"
                          ? "bg-teal-100 text-teal-800"
                          : "bg-slate-200 text-slate-800"
                      }`}
                    >
                      {log.actorRole}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {log.actor.fullName}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>

                <div className="mt-2 font-mono text-[11px] text-slate-700">
                  {String(log.newValues.targetCurrentMa ?? "—")} mA /{" "}
                  {String(log.newValues.pulseWidthUs ?? "—")} µs /{" "}
                  {String(log.newValues.frequencyHz ?? "—")} Hz (Comfort:{" "}
                  {String(log.newValues.comfortMinMa ?? "—")}–
                  {String(log.newValues.comfortMaxMa ?? "—")} mA)
                </div>

                {log.clampedFields.length > 0 && (
                  <div className="mt-1 text-[10px] font-semibold text-amber-700">
                    Server Clamped: {log.clampedFields.join(", ")}
                  </div>
                )}

                <div className="mt-1.5 flex items-center gap-1 font-mono text-[10px] text-slate-500">
                  <FileKey2 className="h-3 w-3 text-emerald-600" />
                  <span>Sig: {log.signature.slice(0, 32)}...</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
