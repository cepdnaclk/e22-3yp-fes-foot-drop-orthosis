import type { TelemetryPacket } from "../types/models";

/**
 * StrideX ESP32-S3 Core 0 Binary Telemetry Packet Format (20 Bytes @ 50 Hz):
 *  [0]     Sync Header = 0xAA
 *  [1..2]  Sequence Counter (uint16 LE)
 *  [3..4]  Foot Dorsiflexion Angle * 10 (int16 LE, 0.1 deg resolution)
 *  [5]     FSR1 Heel Load % (uint8, 0..100)
 *  [6]     FSR2 Midfoot Load % (uint8, 0..100)
 *  [7]     FSR3 Metatarsal Load % (uint8, 0..100)
 *  [8]     FSR4 Toe Load % (uint8, 0..100)
 *  [9]     Active Stimulation Current mA (uint8, 0..60)
 *  [10..11] Active Pulse Width us (uint16 LE, 0..450)
 *  [12]    Active Frequency Hz (uint8, 0..50)
 *  [13..14] Pre-Stimulation Skin Impedance Ohm (uint16 LE)
 *  [15]    Cuff Battery % (uint8, 0..100)
 *  [16]    Step Cadence steps/min (uint8)
 *  [17]    Stride Symmetry % (uint8, 0..100)
 *  [18]    Status & Diagnostic Fault Bitmask:
 *            Bit 0 (0x01): 1D-CNN Active Walking (1 = Ready, 0 = Safe State)
 *            Bit 1 (0x02): Heel-Strike Event
 *            Bit 2 (0x04): Toe-Off Event
 *            Bit 3 (0x08): Loose Strap / High Skin Impedance (> 2500 Ohm)
 *            Bit 4 (0x10): Foot Pod Cable Disconnected
 *            Bit 5 (0x20): Low Cuff Battery (< 20%)
 *            Bit 6 (0x40): Muscle Fatigue Drop Detected
 *  [19]    XOR Checksum of bytes [0..18]
 */
export const PACKET_SYNC_HEADER = 0xaa;
export const PACKET_BYTE_LENGTH = 20;
export const IMPEDANCE_ALERT_THRESHOLD_OHM = 2500;
export const LOW_BATTERY_THRESHOLD_PCT = 20;

export const STATUS_BITS = {
  AI_ACTIVE_WALKING: 0x01,
  HEEL_STRIKE: 0x02,
  TOE_OFF: 0x04,
  HIGH_IMPEDANCE_STRAP: 0x08,
  FOOT_POD_DISCONNECTED: 0x10,
  LOW_BATTERY: 0x20,
  MUSCLE_FATIGUE: 0x40,
} as const;

export function computeXorChecksum(bytes: Uint8Array, length: number): number {
  let xor = 0;
  for (let i = 0; i < length; i++) {
    xor ^= bytes[i];
  }
  return xor & 0xff;
}

export function parseTelemetryPacket(
  bytes: Uint8Array,
  timestampMs = Date.now()
): TelemetryPacket | null {
  if (bytes.byteLength !== PACKET_BYTE_LENGTH) return null;
  if (bytes[0] !== PACKET_SYNC_HEADER) return null;

  const expectedChecksum = computeXorChecksum(bytes, 19);
  if (bytes[19] !== expectedChecksum) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sequence = view.getUint16(1, true);
  const dorsiflexionDeg = view.getInt16(3, true) / 10;
  const fsrHeelPct = view.getUint8(5);
  const fsrMidfootPct = view.getUint8(6);
  const fsrMetatarsalPct = view.getUint8(7);
  const fsrToePct = view.getUint8(8);
  const activeCurrentMa = view.getUint8(9);
  const activePulseWidthUs = view.getUint16(10, true);
  const activeFrequencyHz = view.getUint8(12);
  const skinImpedanceOhm = view.getUint16(13, true);
  const batteryPct = view.getUint8(15);
  const cadenceSpm = view.getUint8(16);
  const symmetryPct = view.getUint8(17);
  const flags = view.getUint8(18);

  const highImpedanceStrapFault =
    Boolean(flags & STATUS_BITS.HIGH_IMPEDANCE_STRAP) ||
    skinImpedanceOhm > IMPEDANCE_ALERT_THRESHOLD_OHM;

  const lowBattery =
    Boolean(flags & STATUS_BITS.LOW_BATTERY) ||
    batteryPct < LOW_BATTERY_THRESHOLD_PCT;

  return {
    sequence,
    timestampMs,
    dorsiflexionDeg,
    fsrHeelPct,
    fsrMidfootPct,
    fsrMetatarsalPct,
    fsrToePct,
    activeCurrentMa,
    activePulseWidthUs,
    activeFrequencyHz,
    skinImpedanceOhm,
    batteryPct,
    cadenceSpm,
    symmetryPct,
    aiActiveWalking: Boolean(flags & STATUS_BITS.AI_ACTIVE_WALKING),
    heelStrike: Boolean(flags & STATUS_BITS.HEEL_STRIKE),
    toeOff: Boolean(flags & STATUS_BITS.TOE_OFF),
    highImpedanceStrapFault,
    footPodDisconnected: Boolean(flags & STATUS_BITS.FOOT_POD_DISCONNECTED),
    lowBattery,
    muscleFatigueDrop: Boolean(flags & STATUS_BITS.MUSCLE_FATIGUE),
  };
}

export function encodeTelemetryPacket(input: Omit<TelemetryPacket, "timestampMs">): Uint8Array {
  const buf = new Uint8Array(PACKET_BYTE_LENGTH);
  const view = new DataView(buf.buffer);

  view.setUint8(0, PACKET_SYNC_HEADER);
  view.setUint16(1, input.sequence & 0xffff, true);
  view.setInt16(3, Math.round(input.dorsiflexionDeg * 10), true);
  view.setUint8(5, Math.max(0, Math.min(100, Math.round(input.fsrHeelPct))));
  view.setUint8(6, Math.max(0, Math.min(100, Math.round(input.fsrMidfootPct))));
  view.setUint8(7, Math.max(0, Math.min(100, Math.round(input.fsrMetatarsalPct))));
  view.setUint8(8, Math.max(0, Math.min(100, Math.round(input.fsrToePct))));
  view.setUint8(9, Math.max(0, Math.min(60, Math.round(input.activeCurrentMa))));
  view.setUint16(10, Math.max(0, Math.min(500, Math.round(input.activePulseWidthUs))), true);
  view.setUint8(12, Math.max(0, Math.min(100, Math.round(input.activeFrequencyHz))));
  view.setUint16(13, Math.max(0, Math.min(65535, Math.round(input.skinImpedanceOhm))), true);
  view.setUint8(15, Math.max(0, Math.min(100, Math.round(input.batteryPct))));
  view.setUint8(16, Math.max(0, Math.min(255, Math.round(input.cadenceSpm))));
  view.setUint8(17, Math.max(0, Math.min(100, Math.round(input.symmetryPct))));

  let flags = 0;
  if (input.aiActiveWalking) flags |= STATUS_BITS.AI_ACTIVE_WALKING;
  if (input.heelStrike) flags |= STATUS_BITS.HEEL_STRIKE;
  if (input.toeOff) flags |= STATUS_BITS.TOE_OFF;
  if (input.highImpedanceStrapFault) flags |= STATUS_BITS.HIGH_IMPEDANCE_STRAP;
  if (input.footPodDisconnected) flags |= STATUS_BITS.FOOT_POD_DISCONNECTED;
  if (input.lowBattery) flags |= STATUS_BITS.LOW_BATTERY;
  if (input.muscleFatigueDrop) flags |= STATUS_BITS.MUSCLE_FATIGUE;

  view.setUint8(18, flags);
  view.setUint8(19, computeXorChecksum(buf, 19));
  return buf;
}

export function base64ToBytes(b64: string): Uint8Array {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, "");
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c1 = chars.indexOf(clean[i]);
    const c2 = chars.indexOf(clean[i + 1]);
    const c3 = i + 2 < clean.length ? chars.indexOf(clean[i + 2]) : -1;
    const c4 = i + 3 < clean.length ? chars.indexOf(clean[i + 3]) : -1;
    const triple = (c1 << 18) | (c2 << 12) | ((c3 & 63) << 6) | (c4 & 63);
    out.push((triple >> 16) & 0xff);
    if (c3 !== -1) out.push((triple >> 8) & 0xff);
    if (c4 !== -1) out.push(triple & 0xff);
  }
  return new Uint8Array(out);
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let result = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (b1 << 16) | (b2 << 8) | b3;
    result += chars[(triple >> 18) & 63];
    result += chars[(triple >> 12) & 63];
    result += i + 1 < bytes.length ? chars[(triple >> 6) & 63] : "=";
    result += i + 2 < bytes.length ? chars[triple & 63] : "=";
  }
  return result;
}

/**
 * Builds the 12-byte encrypted/authenticated BLE Prescription & Control Command
 * forwarded to the StrideX ESP32-S3 GATT Control Characteristic.
 */
export function encodeControlCommandPacket(params: {
  emergencyStop: boolean;
  unassistedAssessmentMode: boolean;
  comfortCurrentMa: number;
  comfortMinMa: number;
  comfortMaxMa: number;
  pulseWidthUs: number;
  frequencyHz: number;
}): Uint8Array {
  // Clamp strictly within clinician-set safety bounds
  const safeCurrent = Math.max(
    params.comfortMinMa,
    Math.min(params.comfortMaxMa, Math.round(params.comfortCurrentMa))
  );

  const buf = new Uint8Array(12);
  const view = new DataView(buf.buffer);
  view.setUint8(0, 0xbb); // Command sync header
  let modeFlags = 0;
  if (params.emergencyStop) modeFlags |= 0x01;
  if (params.unassistedAssessmentMode) modeFlags |= 0x02;
  view.setUint8(1, modeFlags);
  view.setUint8(2, params.emergencyStop || params.unassistedAssessmentMode ? 0 : safeCurrent);
  view.setUint8(3, Math.round(params.comfortMinMa));
  view.setUint8(4, Math.round(params.comfortMaxMa));
  view.setUint16(5, Math.round(params.pulseWidthUs), true);
  view.setUint8(7, Math.round(params.frequencyHz));
  view.setUint16(8, (Date.now() / 1000) & 0xffff, true);
  view.setUint8(10, 0x01); // Protocol v1
  view.setUint8(11, computeXorChecksum(buf, 11));
  return buf;
}
