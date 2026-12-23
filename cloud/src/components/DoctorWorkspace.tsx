"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bluetooth,
  Download,
  Dumbbell,
  FileSpreadsheet,
  FileText,
  History,
  Search,
  Sliders,
  UserCheck,
} from "lucide-react";
import {
  GaitAnalyticsCharts,
  type GaitSessionItem,
} from "@/components/GaitAnalyticsCharts";
import {
  PrescriptionEditor,
  type PrescriptionItem,
} from "@/components/PrescriptionEditor";
import { ExerciseManager, type ExerciseItem } from "@/components/ExerciseManager";
import {
  FaultAndAuditLogs,
  type AuditLogItem,
  type FaultLogItem,
} from "@/components/FaultAndAuditLogs";
import {
  exportClinicalReportPdf,
  exportGaitSessionsCsv,
} from "@/lib/export-report";

interface RosterPatient {
  id: string;
  patientCode: string;
  fullName: string;
  age: number;
  affectedLeg: string;
  deviceSerial: string;
  bleMacAddress: string | null;
  activePrescription: {
    targetCurrentMa: number;
    pulseWidthUs: number;
    frequencyHz: number;
    syncedToMobile: boolean;
  } | null;
  latestSession: {
    peakDorsiflexionDeg: number;
    weekNumber: number;
  } | null;
  unresolvedFaultCount: number;
  totalSessions: number;
}

interface PatientDetailResponse {
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    age: number;
    affectedLeg: string;
    deviceSerial: string;
    bleMacAddress: string | null;
    diagnosisNotes: string | null;
    username: string;
    doctor: {
      id: string;
      doctorCode: string;
      fullName: string;
      hospitalClinic: string;
    };
  };
  activePrescription: PrescriptionItem | null;
  prescriptions: PrescriptionItem[];
  auditLogs: AuditLogItem[];
  exercises: ExerciseItem[];
  gaitSessions: GaitSessionItem[];
  faultLogs: FaultLogItem[];
}

type ActiveTab = "analytics" | "prescription" | "exercises" | "logs";

export function DoctorWorkspace() {
  const [roster, setRoster] = useState<RosterPatient[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingRoster, setLoadingRoster] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<PatientDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("analytics");

  const loadRoster = useCallback(async (q = "") => {
    setLoadingRoster(true);
    try {
      const res = await fetch(
        `/api/patients${q ? `?q=${encodeURIComponent(q)}` : ""}`
      );
      if (res.ok) {
        const data = await res.json();
        const list: RosterPatient[] = data.patients || [];
        setRoster(list);
        setSelectedId((prev) => {
          if (prev && list.some((p) => p.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      }
    } finally {
      setLoadingRoster(false);
    }
  }, []);

  const loadPatientDetail = useCallback(async (patientId: string) => {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/patients/${patientId}`);
      if (res.ok) {
        const data: PatientDetailResponse = await res.json();
        setDetail(data);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  useEffect(() => {
    if (selectedId) {
      loadPatientDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadPatientDetail]);

  const refreshSelected = useCallback(async () => {
    if (selectedId) {
      await Promise.all([loadRoster(searchQuery), loadPatientDetail(selectedId)]);
    }
  }, [selectedId, searchQuery, loadRoster, loadPatientDetail]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Assigned Patient Roster & Search */}
        <aside className="lg:col-span-3">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-teal-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Assigned Patients
                </h2>
              </div>
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                {roster.length}
              </span>
            </div>

            <div className="relative mb-3">
              <Search className="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  loadRoster(val);
                }}
                placeholder="Search Patient ID or Name..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-teal-600"
              />
            </div>

            <div className="max-h-[calc(100vh-240px)] space-y-2 overflow-y-auto pr-1">
              {loadingRoster ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Loading assigned roster...
                </div>
              ) : roster.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No assigned patients match your search.
                </div>
              ) : (
                roster.map((p) => {
                  const selected = p.id === selectedId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedId(p.id)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        selected
                          ? "border-teal-500 bg-teal-50/70 ring-1 ring-teal-500/30"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-bold text-teal-700">
                          {p.patientCode}
                        </span>
                        {p.unresolvedFaultCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {p.unresolvedFaultCount}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-slate-900">
                        {p.fullName}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {p.affectedLeg} Leg • {p.deviceSerial}
                      </div>
                      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 text-[11px]">
                        <span className="font-mono text-slate-600">
                          {p.activePrescription
                            ? `${p.activePrescription.targetCurrentMa} mA • Angle-triggered`
                            : "No Rx"}
                        </span>
                        <span className="font-semibold text-teal-700">
                          {p.latestSession
                            ? `${p.latestSession.peakDorsiflexionDeg.toFixed(1)}° DF`
                            : "0 sessions"}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Main Clinical Area */}
        <main className="lg:col-span-9">
          {!selectedId ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-16 text-center text-sm text-slate-500">
              Select an assigned patient from the roster to inspect recovery analytics
              and adjust FES stimulation settings.
            </div>
          ) : loadingDetail && !detail ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center text-sm text-slate-500">
              Loading clinical telemetry from PostgreSQL...
            </div>
          ) : detail ? (
            <div className="space-y-6">
              {/* Patient Header Banner + Export Buttons */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-teal-800 ring-1 ring-teal-200">
                        {detail.patient.patientCode}
                      </span>
                      <h1 className="text-xl font-bold text-slate-900">
                        {detail.patient.fullName}
                      </h1>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {detail.patient.age} yrs • {detail.patient.affectedLeg} Foot Drop
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Bluetooth className="h-3.5 w-3.5 text-sky-600" />
                        Device: <strong>{detail.patient.deviceSerial}</strong>
                        {detail.patient.bleMacAddress &&
                          ` (${detail.patient.bleMacAddress})`}
                      </span>
                      <span>
                        Mobile Sync:{" "}
                        <strong
                          className={
                            detail.activePrescription?.syncedToMobile
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }
                        >
                          {detail.activePrescription?.syncedToMobile
                            ? "Synced OTA"
                            : "Queued for BLE"}
                        </strong>
                      </span>
                    </div>

                    {detail.patient.diagnosisNotes && (
                      <p className="mt-2 text-xs text-slate-500">
                        {detail.patient.diagnosisNotes}
                      </p>
                    )}
                  </div>

                  {/* One-Click PDF / CSV Clinical Report Export */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => exportGaitSessionsCsv(detail)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportClinicalReportPdf(detail)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                    >
                      <FileText className="h-3.5 w-3.5 text-teal-400" />
                      <Download className="h-3.5 w-3.5" />
                      <span>Export PDF Report</span>
                    </button>
                  </div>
                </div>

                {/* Navigation Tabs */}
                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {[
                    {
                      id: "analytics" as const,
                      label: "Gait Recovery & FSR Carryover",
                      icon: Activity,
                    },
                    {
                      id: "prescription" as const,
                      label: "FES Prescription Control",
                      icon: Sliders,
                    },
                    {
                      id: "exercises" as const,
                      label: "Physiotherapy Exercises",
                      icon: Dumbbell,
                    },
                    {
                      id: "logs" as const,
                      label: `Stimulation, Faults & Audit (${detail.faultLogs.filter((f) => !f.resolved).length} Open)`,
                      icon: History,
                    },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                          active
                            ? "bg-teal-600 text-white shadow-sm"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tab Content */}
              {activeTab === "analytics" && (
                <GaitAnalyticsCharts sessions={detail.gaitSessions} />
              )}

              {activeTab === "prescription" && (
                <PrescriptionEditor
                  key={`${detail.patient.id}-${detail.activePrescription?.version ?? 0}`}
                  patientId={detail.patient.id}
                  activePrescription={detail.activePrescription}
                  onUpdated={refreshSelected}
                />
              )}

              {activeTab === "exercises" && (
                <ExerciseManager
                  key={detail.patient.id}
                  patientId={detail.patient.id}
                  exercises={detail.exercises}
                  onUpdated={refreshSelected}
                />
              )}

              {activeTab === "logs" && (
                <FaultAndAuditLogs
                  patientId={detail.patient.id}
                  sessions={detail.gaitSessions}
                  faultLogs={detail.faultLogs}
                  auditLogs={detail.auditLogs}
                  onUpdated={refreshSelected}
                />
              )}
            </div>
          ) : null}
        </main>
      </div>
    </div>
  );
}
