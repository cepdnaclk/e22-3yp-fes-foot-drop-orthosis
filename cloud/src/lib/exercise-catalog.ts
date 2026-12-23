import crypto from "crypto";
import type { ExerciseCatalog, ExerciseDeviceMode, PatientExercise } from "@prisma/client";
import { prisma } from "./prisma";
import { PRESET_EXERCISES } from "./constants";

export type PatientExerciseWithCatalog = PatientExercise & {
  exerciseCatalog: ExerciseCatalog;
};

/**
 * Ensures the master Exercise_Catalog table contains all 6 standard StrideX
 * rehabilitation exercises without duplicating titles or instructions.
 */
export async function ensureExerciseCatalogSeeded(): Promise<Map<string, ExerciseCatalog>> {
  const map = new Map<string, ExerciseCatalog>();
  for (const preset of PRESET_EXERCISES) {
    const row = await prisma.exerciseCatalog.upsert({
      where: { presetKey: preset.presetKey },
      update: {},
      create: {
        presetKey: preset.presetKey,
        title: preset.title,
        instructions: preset.defaultInstructions,
        defaultSets: preset.defaultSets,
        defaultReps: preset.defaultReps,
        recommendedMode: preset.recommendedMode,
      },
    });
    map.set(row.presetKey, row);
  }
  return map;
}

/**
 * Resolves a preset or custom exercise to a single normalized Exercise_Catalog row.
 * Preset exercises reuse their existing catalog row when title & instructions match;
 * custom or doctor-tailored instructions create/reuse a deterministic catalog entry.
 */
export async function findOrCreateCatalogExercise(params: {
  presetKey: string;
  title: string;
  instructions: string;
  defaultSets: number;
  defaultReps: number;
  recommendedMode: ExerciseDeviceMode;
}): Promise<ExerciseCatalog> {
  const cleanTitle = params.title.trim();
  const cleanInstructions = params.instructions.trim();
  const cleanPreset = params.presetKey.trim() || "CUSTOM";

  // 1. If matching an existing standard preset (unchanged text), reuse it directly
  if (cleanPreset !== "CUSTOM") {
    const existingPreset = await prisma.exerciseCatalog.findUnique({
      where: { presetKey: cleanPreset },
    });
    if (
      existingPreset &&
      existingPreset.title === cleanTitle &&
      existingPreset.instructions === cleanInstructions
    ) {
      return existingPreset;
    }
  }

  // 2. Check if an identical catalog entry already exists (prevents duplicate custom rows)
  const existingExact = await prisma.exerciseCatalog.findFirst({
    where: {
      title: cleanTitle,
      instructions: cleanInstructions,
    },
  });
  if (existingExact) return existingExact;

  // 3. Create a single deduplicated catalog entry keyed by deterministic hash
  const hash = crypto
    .createHash("sha256")
    .update(`${cleanPreset}|${cleanTitle}|${cleanInstructions}`)
    .digest("hex")
    .slice(0, 10);

  const uniqueKey =
    cleanPreset === "CUSTOM" ? `CUSTOM_${hash}` : `${cleanPreset}_${hash}`;

  return prisma.exerciseCatalog.upsert({
    where: { presetKey: uniqueKey },
    update: {},
    create: {
      presetKey: uniqueKey,
      title: cleanTitle,
      instructions: cleanInstructions,
      defaultSets: params.defaultSets,
      defaultReps: params.defaultReps,
      recommendedMode: params.recommendedMode,
    },
  });
}

/**
 * Projects a normalized PatientExercise + joined ExerciseCatalog into the exact
 * API payload shape expected by the Web Portal and Mobile App.
 */
export function formatPatientExercise(pe: PatientExerciseWithCatalog) {
  return {
    id: pe.id,
    patientId: pe.patientId,
    exerciseCatalogId: pe.exerciseCatalogId,
    assignedByDoctorId: pe.assignedByDoctorId,
    presetKey: pe.exerciseCatalog.presetKey,
    title: pe.exerciseCatalog.title,
    instructions: pe.exerciseCatalog.instructions,
    targetSets: pe.targetSets,
    targetReps: pe.targetReps,
    deviceMode: pe.deviceMode,
    isActive: pe.isActive,
    completedCount: pe.completedCount,
    lastCompletedAt: pe.lastCompletedAt,
    createdAt: pe.createdAt,
    updatedAt: pe.updatedAt,
  };
}
