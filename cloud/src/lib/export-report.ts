import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ExportPatientReportData {
  patient: {
    patientCode: string;
    fullName: string;
    age: number;
    affectedLeg: string;
    deviceSerial: string;
    bleMacAddress?: string | null;
    diagnosisNotes?: string | null;
    doctor: {
      fullName: string;
      doctorCode: string;
      hospitalClinic: string;
    };
  };
  activePrescription: {
    version: number;
    targetCurrentMa: number;
    pulseWidthUs: number;
    frequencyHz: number;
    comfortMinMa: number;
    comfortMaxMa: number;
    createdByRole: string;
    signature: string;
    signatureValid?: boolean;
    signedAt: string;
  } | null;
  gaitSessions: Array<{
    sessionNumber: number;
    weekNumber: number;
    recordedAt: string;
    durationSeconds: number;
    isBaselineUnassisted: boolean;
    peakDorsiflexionDeg: number;
    stepCadenceSpm: number;
    strideSymmetryPct: number;
    totalSteps: number;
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
  }>;
  faultLogs: Array<{
    faultType: string;
    severity: string;
    impedanceOhm: number | null;
    message: string;
    occurredAt: string;
    resolved: boolean;
  }>;
}

export function exportClinicalReportPdf(data: ExportPatientReportData) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const { patient, activePrescription, gaitSessions, faultLogs } = data;

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text("StrideX Smart FES System — Clinical Gait & Prescription Report", 14, 13);
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated: ${new Date().toLocaleString()} | Hardware: ESP32 Biphasic Charge-Balanced Trapezoidal FES`,
    14,
    21
  );

  // Patient Demographics
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text("1. Patient & Hardware Binding", 14, 38);
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Patient ID: ${patient.patientCode}    Name: ${patient.fullName}    Age: ${patient.age} yrs`, 14, 45);
  doc.text(
    `Affected Leg: ${patient.affectedLeg}    StrideX Serial: ${patient.deviceSerial}    BLE MAC: ${patient.bleMacAddress || "Pending"}`,
    14,
    51
  );
  doc.text(
    `Assigned Clinician: ${patient.doctor.fullName} (${patient.doctor.doctorCode}) — ${patient.doctor.hospitalClinic}`,
    14,
    57
  );

  // Active Prescription
  let nextY = 66;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text("2. Active Signed Stimulation Prescription", 14, nextY);
  nextY += 6;
  if (activePrescription) {
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      `Target Current: ${activePrescription.targetCurrentMa} mA (Comfort: ${activePrescription.comfortMinMa}-${activePrescription.comfortMaxMa} mA) | Pulse Width: ${activePrescription.pulseWidthUs} us | Frequency: ${activePrescription.frequencyHz} Hz`,
      14,
      nextY
    );
    nextY += 5;
    doc.text(
      `Version: v${activePrescription.version} (${activePrescription.createdByRole}) | HMAC-SHA256: ${activePrescription.signature.slice(0, 28)}... (${activePrescription.signatureValid ? "VERIFIED" : "UNVERIFIED"})`,
      14,
      nextY
    );
    nextY += 8;
  } else {
    doc.setFontSize(9.5);
    doc.text("No active prescription recorded.", 14, nextY);
    nextY += 8;
  }

  // Gait Sessions Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text("3. Longitudinal Gait Recovery & Stimulation Telemetry", 14, nextY);

  autoTable(doc, {
    startY: nextY + 3,
    head: [
      [
        "Wk",
        "Date",
        "Mode",
        "DF (°)",
        "Cadence",
        "Sym (%)",
        "mA / us / Hz",
        "H2T FSR",
        "Fatigue",
      ],
    ],
    body: gaitSessions.map((s) => [
      `W${s.weekNumber}`,
      new Date(s.recordedAt).toLocaleDateString(),
      s.isBaselineUnassisted ? "5m Baseline" : "FES Assisted",
      s.peakDorsiflexionDeg.toFixed(1),
      `${s.stepCadenceSpm.toFixed(0)} spm`,
      `${s.strideSymmetryPct.toFixed(1)}%`,
      s.isBaselineUnassisted
        ? "0 / 0 / 0"
        : `${s.deliveredCurrentMa} / ${s.deliveredPulseWidthUs} / ${s.deliveredFrequencyHz}`,
      s.heelToToeVerified ? "Verified" : "Abnormal",
      `${s.muscleFatigueDropPct.toFixed(1)}%`,
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [13, 148, 136] },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? nextY + 35;

  // Fault Logs
  if (faultLogs.length > 0 && finalY < 250) {
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.text("4. Device Fault & Impedance Alerts", 14, finalY + 10);
    autoTable(doc, {
      startY: finalY + 13,
      head: [["Date", "Fault Type", "Severity", "Impedance", "Status", "Details"]],
      body: faultLogs.map((f) => [
        new Date(f.occurredAt).toLocaleDateString(),
        f.faultType,
        f.severity,
        f.impedanceOhm ? `${f.impedanceOhm} Ω` : "—",
        f.resolved ? "Resolved" : "Open",
        f.message,
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [51, 65, 85] },
    });
  }

  doc.save(`StrideX_Report_${patient.patientCode}_${patient.fullName.replace(/\s+/g, "_")}.pdf`);
}

export function exportGaitSessionsCsv(data: ExportPatientReportData) {
  const headers = [
    "PatientCode",
    "PatientName",
    "DeviceSerial",
    "SessionNumber",
    "WeekNumber",
    "RecordedAt",
    "Mode",
    "DurationSeconds",
    "PeakDorsiflexionDeg",
    "StepCadenceSpm",
    "StrideSymmetryPct",
    "TotalSteps",
    "FsrHeelPct",
    "FsrMidfootPct",
    "FsrMetatarsalPct",
    "FsrToePct",
    "HeelToToeVerified",
    "DeliveredCurrentMa",
    "DeliveredPulseWidthUs",
    "DeliveredFrequencyHz",
    "MuscleFatigueDropPct",
    "AvgSkinImpedanceOhm",
  ];

  const rows = data.gaitSessions.map((s) => [
    data.patient.patientCode,
    `"${data.patient.fullName}"`,
    data.patient.deviceSerial,
    s.sessionNumber,
    s.weekNumber,
    s.recordedAt,
    s.isBaselineUnassisted ? "UNASSISTED_BASELINE" : "FES_ASSISTED",
    s.durationSeconds,
    s.peakDorsiflexionDeg,
    s.stepCadenceSpm,
    s.strideSymmetryPct,
    s.totalSteps,
    s.fsrHeelPct,
    s.fsrMidfootPct,
    s.fsrMetatarsalPct,
    s.fsrToePct,
    s.heelToToeVerified,
    s.deliveredCurrentMa,
    s.deliveredPulseWidthUs,
    s.deliveredFrequencyHz,
    s.muscleFatigueDropPct,
    s.avgSkinImpedanceOhm,
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `StrideX_GaitTelemetry_${data.patient.patientCode}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
