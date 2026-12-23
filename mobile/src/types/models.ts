export interface DoctorSummary {
  id: string;
  doctorCode: string;
  fullName: string;
  specialty?: string;
  hospitalClinic: string;
}

export interface PatientProfile {
  id: string;
  patientCode: string;
  fullName: string;
  age: number;
  affectedLeg: "LEFT" | "RIGHT" | "BILATERAL";
  deviceSerial: string;
  bleMacAddress?: string | null;
  doctor: DoctorSummary;
}

export interface ActivePrescription {
  id: string;
  version: number;
  targetCurrentMa: number;
  pulseWidthUs: number;
  frequencyHz: number;
  comfortMinMa: number;
  comfortMaxMa: number;
  waveformType?: string;
  clinicalNote?: string | null;
  signature: string;
  signatureValid: boolean;
  signedAt?: string;
}

export interface ExerciseAssignment {
  id: string;
  presetKey: string;
  title: string;
  instructions: string;
  targetSets: number;
  targetReps: number;
  deviceMode: "WEAR_STRIDEX" | "WITHOUT_DEVICE";
  isActive: boolean;
  completedCount: number;
  lastCompletedAt?: string | null;
}

export interface MobileAccountInfo {
  username: string;
  email: string | null;
  maskedEmail: string | null;
}

export interface MobileAuthSession {
  token: string;
  mustChangePassword: boolean;
  account: MobileAccountInfo;
  patient: PatientProfile;
  activePrescription: ActivePrescription | null;
  exercises: ExerciseAssignment[];
}

export type FaultCode =
  | "HIGH_IMPEDANCE"
  | "LOOSE_STRAP"
  | "MUSCLE_FATIGUE"
  | "BLE_DISCONNECT"
  | "FOOT_POD_DISCONNECT"
  | "LOW_BATTERY";

export interface TelemetryPacket {
  sequence: number;
  timestampMs: number;
  dorsiflexionDeg: number;
  fsrHeelPct: number;
  fsrMidfootPct: number;
  fsrMetatarsalPct: number;
  fsrToePct: number;
  activeCurrentMa: number;
  activePulseWidthUs: number;
  activeFrequencyHz: number;
  skinImpedanceOhm: number;
  batteryPct: number;
  cadenceSpm: number;
  symmetryPct: number;
  aiActiveWalking: boolean; // true = Active Walking (Stim Ready), false = Safe State (Paused)
  heelStrike: boolean;
  toeOff: boolean;
  highImpedanceStrapFault: boolean; // > 2.5 kOhm
  footPodDisconnected: boolean;
  lowBattery: boolean; // < 20%
  muscleFatigueDrop: boolean;
}

export interface FaultRecord {
  faultType: FaultCode;
  severity: "INFO" | "WARNING" | "CRITICAL";
  impedanceOhm?: number;
  message: string;
  occurredAt: string;
}

export interface SessionUploadPayload {
  localId: string;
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
  faults: FaultRecord[];
}
