export const FES_LIMITS = {
  currentMa: {
    min: 10,
    max: 60,
    defaultVal: 24,
    unit: "mA",
    label: "Target Current Intensity",
  },
  pulseWidthUs: {
    min: 100,
    max: 450,
    optimalMin: 120,
    optimalMax: 220,
    defaultVal: 180,
    unit: "µs",
    label: "Pulse Width",
  },
  frequencyHz: {
    min: 15,
    max: 50,
    optimalMin: 25,
    optimalMax: 35,
    defaultVal: 30,
    unit: "Hz",
    label: "Stimulation Frequency",
  },
} as const;

export const HARDWARE_SPEC = {
  microcontroller: "ESP32 + TensorFlow Lite CNN (95.63% accuracy, <1 ms latency)",
  imuSensor: "LSM6DSOXTR 6-DOF IMU @ 100 Hz (100x6 sliding window)",
  amplifier: "OPA452 / OPA454 + AD620 Biphasic Charge-Balanced Trapezoidal (70 Vpp)",
  skinImpedanceModelOhm: 2000,
  electrodeSpec: "Carbon Rubber Pad (34.29 cm², J = 0.875 A/m²)",
} as const;

export interface PresetExerciseOption {
  presetKey: string;
  title: string;
  defaultInstructions: string;
  defaultSets: number;
  defaultReps: number;
  recommendedMode: "WEAR_STRIDEX" | "WITHOUT_DEVICE";
  animationLabel: string;
}

export const PRESET_EXERCISES: PresetExerciseOption[] = [
  {
    presetKey: "ANKLE_DORSIFLEXION_SEATED",
    title: "Seated Ankle Dorsiflexion Lift",
    defaultInstructions:
      "Sit upright with heel planted on floor. Lift forefoot upward toward shin smoothly, hold 3 seconds, then lower slowly.",
    defaultSets: 3,
    defaultReps: 15,
    recommendedMode: "WEAR_STRIDEX",
    animationLabel: "Anim: Seated Dorsiflexion Arc",
  },
  {
    presetKey: "HEEL_TO_TOE_GAIT_DRILL",
    title: "Heel-to-Toe Strike Sequence Walk",
    defaultInstructions:
      "Walk 10 meters focusing on distinct heel strike before midfoot roll and toe push-off with synchronized FES trigger.",
    defaultSets: 4,
    defaultReps: 10,
    recommendedMode: "WEAR_STRIDEX",
    animationLabel: "Anim: 4-Zone FSR Gait Roll",
  },
  {
    presetKey: "RESISTANCE_BAND_DORSIFLEXION",
    title: "Resistance Band Tibialis Pull",
    defaultInstructions:
      "Loop light elastic band over forefoot anchored ahead; pull toes toward knee against resistance without rotating hip.",
    defaultSets: 3,
    defaultReps: 12,
    recommendedMode: "WITHOUT_DEVICE",
    animationLabel: "Anim: Banded Tibialis Contraction",
  },
  {
    presetKey: "UNASSISTED_TOE_CLEARANCE",
    title: "5-Min Unassisted Carryover Walk",
    defaultInstructions:
      "Complete 5-minute unassisted baseline walk on level surface to measure independent dorsiflexion motor carryover.",
    defaultSets: 1,
    defaultReps: 1,
    recommendedMode: "WITHOUT_DEVICE",
    animationLabel: "Anim: Unassisted Baseline Stride",
  },
  {
    presetKey: "TOE_TAPS_CADENCE",
    title: "Metronome Toe-Tap Cadence Drill",
    defaultInstructions:
      "Keep heel anchored and tap forefoot to steady rhythm to build tibialis anterior endurance and neural recruitment.",
    defaultSets: 3,
    defaultReps: 20,
    recommendedMode: "WITHOUT_DEVICE",
    animationLabel: "Anim: Rhythmic Forefoot Tap",
  },
  {
    presetKey: "STANDING_HEEL_ROCK",
    title: "Supported Standing Heel Rock",
    defaultInstructions:
      "Hold sturdy rail, shift weight gently onto heels while lifting both forefeet clear of floor for 2 seconds.",
    defaultSets: 3,
    defaultReps: 12,
    recommendedMode: "WEAR_STRIDEX",
    animationLabel: "Anim: Supported Heel Balance",
  },
];
