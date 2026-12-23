import { FES_LIMITS } from "./constants";

export interface RawStimulationParams {
  targetCurrentMa: number;
  pulseWidthUs: number;
  frequencyHz: number;
  comfortMinMa: number;
  comfortMaxMa: number;
}

export interface ClampedStimulationResult {
  params: RawStimulationParams;
  clampedFields: string[];
}

function clampInt(val: number, min: number, max: number): { value: number; wasClamped: boolean } {
  const num = Number.isFinite(val) ? Math.round(val) : min;
  if (num < min) return { value: min, wasClamped: true };
  if (num > max) return { value: max, wasClamped: true };
  return { value: num, wasClamped: false };
}

/**
 * Enforces strict server-side medical bounds for StrideX FES stimulation:
 * - Target Current: 10-60 mA
 * - Pulse Width: 100-450 us (clinical smooth band: 120-220 us)
 * - Frequency: 15-50 Hz (clinical smooth band: 25-35 Hz)
 * - Comfort bounds ordered: 10 <= comfortMinMa <= targetCurrentMa <= comfortMaxMa <= 60
 */
export function clampStimulationParams(input: RawStimulationParams): ClampedStimulationResult {
  const clampedFields: string[] = [];

  const cur = clampInt(
    input.targetCurrentMa,
    FES_LIMITS.currentMa.min,
    FES_LIMITS.currentMa.max
  );
  if (cur.wasClamped) clampedFields.push("targetCurrentMa");

  const pw = clampInt(
    input.pulseWidthUs,
    FES_LIMITS.pulseWidthUs.min,
    FES_LIMITS.pulseWidthUs.max
  );
  if (pw.wasClamped) clampedFields.push("pulseWidthUs");

  const freq = clampInt(
    input.frequencyHz,
    FES_LIMITS.frequencyHz.min,
    FES_LIMITS.frequencyHz.max
  );
  if (freq.wasClamped) clampedFields.push("frequencyHz");

  const cMin = clampInt(input.comfortMinMa, FES_LIMITS.currentMa.min, cur.value);
  if (cMin.wasClamped) clampedFields.push("comfortMinMa");

  const cMax = clampInt(input.comfortMaxMa, cur.value, FES_LIMITS.currentMa.max);
  if (cMax.wasClamped) clampedFields.push("comfortMaxMa");

  return {
    params: {
      targetCurrentMa: cur.value,
      pulseWidthUs: pw.value,
      frequencyHz: freq.value,
      comfortMinMa: cMin.value,
      comfortMaxMa: cMax.value,
    },
    clampedFields,
  };
}
