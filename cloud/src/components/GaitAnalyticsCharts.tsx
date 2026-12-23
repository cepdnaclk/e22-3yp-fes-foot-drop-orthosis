"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, CheckCircle2, Cpu, Footprints, AlertTriangle } from "lucide-react";

export interface GaitSessionItem {
  id: string;
  sessionNumber: number;
  weekNumber: number;
  recordedAt: string;
  durationSeconds: number;
  isBaselineUnassisted: boolean;
  peakDorsiflexionDeg: number;
  stepCadenceSpm: number;
  strideSymmetryPct: number;
  totalSteps: number;
  aiFootLiftAccuracy: number;
  aiLatencyUs: number;
  fsrHeelPct: number;
  fsrMidfootPct: number;
  fsrMetatarsalPct: number;
  fsrToePct: number;
  heelToToeVerified: boolean;
  deliveredCurrentMa: number;
  deliveredPulseWidthUs: number;
  deliveredFrequencyHz: number;
  muscleFatigueDropPct: number;
  avgSkinImpedanceOhm: number;
}

export function GaitAnalyticsCharts({ sessions }: { sessions: GaitSessionItem[] }) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
        No gait telemetry sessions uploaded from the StrideX Mobile App yet. Once the
        patient completes a BLE walking session or 5-minute unassisted baseline test,
        longitudinal recovery charts will populate automatically.
      </div>
    );
  }

  const latest = sessions[sessions.length - 1];
  const first = sessions[0];
  const dfDelta = latest.peakDorsiflexionDeg - first.peakDorsiflexionDeg;
  const baselineSessions = sessions.filter((s) => s.isBaselineUnassisted);

  const chartData = sessions.map((s) => ({
    label: `W${s.weekNumber}${s.isBaselineUnassisted ? " (Base)" : ""}`,
    dorsiflexion: Number(s.peakDorsiflexionDeg.toFixed(1)),
    cadence: Number(s.stepCadenceSpm.toFixed(0)),
    symmetry: Number(s.strideSymmetryPct.toFixed(1)),
    currentMa: s.deliveredCurrentMa,
    heel: Number(s.fsrHeelPct.toFixed(1)),
    midfoot: Number(s.fsrMidfootPct.toFixed(1)),
    metatarsal: Number(s.fsrMetatarsalPct.toFixed(1)),
    toe: Number(s.fsrToePct.toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      {/* Top Clinical KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Peak Dorsiflexion (IMU)</span>
            <Footprints className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {latest.peakDorsiflexionDeg.toFixed(1)}°
            </span>
            <span
              className={`text-xs font-semibold ${
                dfDelta >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}
            >
              {dfDelta >= 0 ? "+" : ""}
              {dfDelta.toFixed(1)}° vs W{first.weekNumber}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Shank &amp; forefoot 6-DOF LSM6DSOXTR @ 100 Hz
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Step Cadence &amp; Symmetry</span>
            <Activity className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {latest.stepCadenceSpm.toFixed(0)}
            </span>
            <span className="text-xs text-slate-500">steps/min</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-600">
            Stride Symmetry:{" "}
            <strong className="text-sky-700">
              {latest.strideSymmetryPct.toFixed(1)}%
            </strong>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>4-FSR Heel-to-Toe Strike</span>
            {latest.heelToToeVerified ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            )}
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900">
            {latest.heelToToeVerified ? "Heel-to-Toe Verified" : "Midfoot Dominant"}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            H:{latest.fsrHeelPct}% M:{latest.fsrMidfootPct}% MT:{latest.fsrMetatarsalPct}% T:
            {latest.fsrToePct}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>ESP32 TFLite CNN Detection</span>
            <Cpu className="h-4 w-4 text-slate-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {latest.aiFootLiftAccuracy.toFixed(1)}%
            </span>
            <span className="font-mono text-xs text-slate-700">
              {latest.aiLatencyUs} µs
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            On-device inference &lt;1 ms latency
          </div>
        </div>
      </div>

      {/* Longitudinal Recovery Trends */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              Longitudinal Gait Recovery (IMU Kinematics)
            </h3>
            <p className="text-xs text-slate-500">
              Multi-week Peak Dorsiflexion (°), Step Cadence (spm), and Stride Symmetry (%)
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="dorsiflexion"
                  name="Peak Dorsiflexion (°)"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cadence"
                  name="Step Cadence (spm)"
                  stroke="#0284c7"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="symmetry"
                  name="Stride Symmetry (%)"
                  stroke="#6366f1"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Carryover Analysis: Current (mA) vs Dorsiflexion (°) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              Motor Carryover Analysis: Current (mA) vs. Dorsiflexion (°)
            </h3>
            <p className="text-xs text-slate-500">
              Confirms independent motor recovery as stimulation current tapers or during 5-min unassisted baseline tests
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="ma" tick={{ fontSize: 11 }} label={{ value: "mA", angle: -90, position: "insideLeft", fontSize: 11 }} />
                <YAxis yAxisId="deg" orientation="right" tick={{ fontSize: 11 }} label={{ value: "Deg (°)", angle: 90, position: "insideRight", fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  yAxisId="ma"
                  dataKey="currentMa"
                  name="Delivered Current (mA)"
                  fill="#cbd5e1"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="deg"
                  type="monotone"
                  dataKey="dorsiflexion"
                  name="Achieved Dorsiflexion (°)"
                  stroke="#0d9488"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4-Channel Insole FSR Sequence + 5-Min Baseline Logs */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">
              4-Insole FSR Strike Sequence Distribution (%)
            </h3>
            <p className="text-xs text-slate-500">
              Tracks progression from flat-foot/midfoot landing toward physiological heel-to-toe roll
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="heel" stackId="fsr" name="FSR1 Heel (%)" fill="#0d9488" />
                <Bar dataKey="midfoot" stackId="fsr" name="FSR2 Midfoot (%)" fill="#f59e0b" />
                <Bar dataKey="metatarsal" stackId="fsr" name="FSR3 Metatarsal (%)" fill="#38bdf8" />
                <Bar dataKey="toe" stackId="fsr" name="FSR4 Toe (%)" fill="#6366f1" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                5-Minute Unassisted Baseline Test Logs
              </h3>
              <p className="text-xs text-slate-500">
                Sessions conducted with FES output disabled (0 mA) to measure neuroplastic carryover
              </p>
            </div>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700">
              {baselineSessions.length} Logged
            </span>
          </div>

          {baselineSessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
              No 5-minute unassisted baseline tests recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Week</th>
                    <th className="py-2 pr-3 font-semibold">Date</th>
                    <th className="py-2 pr-3 font-semibold">Peak DF</th>
                    <th className="py-2 pr-3 font-semibold">Cadence</th>
                    <th className="py-2 pr-3 font-semibold">Symmetry</th>
                    <th className="py-2 font-semibold">H2T FSR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {baselineSessions.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">
                        W{s.weekNumber}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {new Date(s.recordedAt).toLocaleDateString()}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-teal-700">
                        {s.peakDorsiflexionDeg.toFixed(1)}°
                      </td>
                      <td className="py-2.5 pr-3">{s.stepCadenceSpm.toFixed(0)} spm</td>
                      <td className="py-2.5 pr-3">{s.strideSymmetryPct.toFixed(1)}%</td>
                      <td className="py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            s.heelToToeVerified
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {s.heelToToeVerified ? "Verified" : "Abnormal"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
