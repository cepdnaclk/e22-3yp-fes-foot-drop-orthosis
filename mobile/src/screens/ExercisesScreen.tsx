import React, { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { COLORS } from "../theme/colors";
import type { ExerciseAssignment } from "../types/models";
import { ExerciseAnimationFigure } from "../components/ExerciseAnimationFigure";
import { reportExerciseCompleted } from "../services/api";

interface ExercisesScreenProps {
  exercises: ExerciseAssignment[];
  onRefreshSync: () => Promise<void>;
  onLocalExerciseIncrement: (exerciseId: string) => void;
}

const STANDARD_LIBRARY_EXERCISES: ExerciseAssignment[] = [
  {
    id: "lib-seated-df",
    presetKey: "ANKLE_DORSIFLEXION_SEATED",
    title: "Seated Ankle Dorsiflexion Lift",
    instructions:
      "Sit upright with heel planted on floor. Lift forefoot upward toward shin smoothly, hold 3 seconds, then lower slowly.",
    targetSets: 3,
    targetReps: 15,
    deviceMode: "WEAR_STRIDEX",
    completedCount: 0,
    isActive: true,
  },
  {
    id: "lib-gait-roll",
    presetKey: "HEEL_TO_TOE_GAIT_DRILL",
    title: "Heel-to-Toe Strike Sequence Walk",
    instructions:
      "Walk 10 meters focusing on distinct heel strike before midfoot roll and toe push-off with synchronized FES trigger.",
    targetSets: 4,
    targetReps: 10,
    deviceMode: "WEAR_STRIDEX",
    completedCount: 0,
    isActive: true,
  },
  {
    id: "lib-band-pull",
    presetKey: "RESISTANCE_BAND_DORSIFLEXION",
    title: "Resistance Band Tibialis Pull",
    instructions:
      "Sit with leg extended and elastic band anchored ahead. Pull toes back toward shin against band resistance and hold 2 seconds.",
    targetSets: 3,
    targetReps: 12,
    deviceMode: "WITHOUT_DEVICE",
    completedCount: 0,
    isActive: true,
  },
  {
    id: "lib-standing-rock",
    presetKey: "STANDING_HEEL_ROCK",
    title: "Supported Standing Heel Rock",
    instructions:
      "Hold sturdy balance rail, shift weight gently onto heels while lifting both forefeet clear of floor for 2 seconds.",
    targetSets: 3,
    targetReps: 12,
    deviceMode: "WEAR_STRIDEX",
    completedCount: 0,
    isActive: true,
  },
  {
    id: "lib-toe-taps",
    presetKey: "TOE_TAPS_CADENCE",
    title: "Metronome Toe-Tap Cadence Drill",
    instructions:
      "Keep heel anchored on floor and tap forefoot rhythmically to build tibialis anterior endurance.",
    targetSets: 3,
    targetReps: 20,
    deviceMode: "WITHOUT_DEVICE",
    completedCount: 0,
    isActive: true,
  },
  {
    id: "lib-unassisted-walk",
    presetKey: "UNASSISTED_TOE_CLEARANCE",
    title: "5-Min Unassisted Carryover Walk",
    instructions:
      "Walk naturally on a level walkway without stimulation to practice active forefoot clearance and motor carryover.",
    targetSets: 1,
    targetReps: 1,
    deviceMode: "WITHOUT_DEVICE",
    completedCount: 0,
    isActive: true,
  },
];

export function ExercisesScreen({
  exercises,
  onRefreshSync,
  onLocalExerciseIncrement,
}: ExercisesScreenProps) {
  const [activeTimerId, setActiveTimerId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [checkedSets, setCheckedSets] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showFullLibrary, setShowFullLibrary] = useState(false);

  useEffect(() => {
    if (!activeTimerId) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          setActiveTimerId(null);
          return 45;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [activeTimerId]);

  async function toggleSetCheckbox(
    ex: ExerciseAssignment,
    setIndex: number,
    isPreviewOnly: boolean
  ) {
    const currentDone = checkedSets[ex.id] ?? 0;
    const nextDone = setIndex + 1 === currentDone ? setIndex : setIndex + 1;
    setCheckedSets((prev) => ({ ...prev, [ex.id]: nextDone }));

    if (nextDone >= ex.targetSets && !isPreviewOnly) {
      onLocalExerciseIncrement(ex.id);
      const synced = await reportExerciseCompleted(ex.id);
      setFeedback(
        synced
          ? `Completed "${ex.title}" — synced to your Doctor's Web Portal!`
          : `Completed "${ex.title}" — saved offline and queued for sync.`
      );
    }
  }

  const displayedExercises = showFullLibrary
    ? STANDARD_LIBRARY_EXERCISES
    : exercises;
  const isShowingPreview = showFullLibrary;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={styles.heading}>Guided Rehab Exercises</Text>
          <Text style={styles.subheading}>
            {showFullLibrary
              ? "Reference Library • All 6 Foot-Drop Demonstrations"
              : exercises.length > 0
                ? `${exercises.length} clinician-assigned exercise(s) • Full human motion guides`
                : "No exercises assigned by your doctor yet"}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {showFullLibrary && (
            <Pressable
              style={styles.libraryBtn}
              onPress={() => setShowFullLibrary(false)}
            >
              <Text style={styles.libraryBtnText}>My Assigned</Text>
            </Pressable>
          )}
          <Pressable style={styles.refreshBtn} onPress={onRefreshSync}>
            <Text style={styles.refreshText}>Refresh</Text>
          </Pressable>
        </View>
      </View>

      {!showFullLibrary && exercises.length === 0 && (
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerText}>
            Your doctor has not assigned any exercises yet. Once your clinician
            adds exercises in the web portal, tap Refresh to see them here.
          </Text>
        </View>
      )}

      {feedback && (
        <View style={styles.feedbackBox}>
          <Text style={styles.feedbackText}>{feedback}</Text>
        </View>
      )}

      {displayedExercises.map((ex) => {
        const doneSets = checkedSets[ex.id] ?? 0;
        const isTiming = activeTimerId === ex.id;
        const wearDevice = ex.deviceMode === "WEAR_STRIDEX";

        return (
          <View key={ex.id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.exTitle}>{ex.title}</Text>
              <View
                style={[
                  styles.modeBadge,
                  wearDevice ? styles.modeWear : styles.modeWithout,
                ]}
              >
                <Text
                  style={[
                    styles.modeText,
                    wearDevice ? styles.modeWearText : styles.modeWithoutText,
                  ]}
                >
                  {wearDevice ? "Wear StrideX" : "Without Device"}
                </Text>
              </View>
            </View>

            <Text style={styles.setsReps}>
              Target: {ex.targetSets} sets × {ex.targetReps} reps
              {!isShowingPreview
                ? ` • Completed ${ex.completedCount}× total`
                : ""}
            </Text>

            <ExerciseAnimationFigure
              presetKey={ex.presetKey}
              title={ex.title}
              instructions={ex.instructions}
              deviceMode={ex.deviceMode}
            />

            <Text style={styles.instructions}>{ex.instructions}</Text>

            {/* Built-In Countdown Set Timer */}
            <View style={styles.timerRow}>
              <Pressable
                style={[styles.timerBtn, isTiming && styles.timerBtnActive]}
                onPress={() => {
                  if (isTiming) {
                    setActiveTimerId(null);
                    setSecondsLeft(45);
                  } else {
                    setSecondsLeft(45);
                    setActiveTimerId(ex.id);
                  }
                }}
              >
                <Text style={styles.timerBtnText}>
                  {isTiming
                    ? `Stop Set Timer (0:${String(secondsLeft).padStart(2, "0")})`
                    : "▶ Start 45s Set Timer"}
                </Text>
              </Pressable>
            </View>

            {/* Daily Set Completion Checkboxes */}
            <Text style={styles.checkHeading}>Daily Set Checklist:</Text>
            <View style={styles.checkRow}>
              {Array.from({ length: ex.targetSets }).map((_, idx) => {
                const checked = idx < doneSets;
                return (
                  <Pressable
                    key={idx}
                    onPress={() =>
                      toggleSetCheckbox(ex, idx, isShowingPreview)
                    }
                    style={[styles.setBox, checked && styles.setBoxChecked]}
                  >
                    <Text
                      style={[
                        styles.setBoxText,
                        checked && styles.setBoxTextChecked,
                      ]}
                    >
                      {checked ? "✓ " : ""}Set {idx + 1}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    gap: 8,
  },
  headerTextCol: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    gap: 6,
  },
  heading: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  subheading: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  libraryBtn: {
    backgroundColor: COLORS.tealSoft,
    borderWidth: 1,
    borderColor: COLORS.tealBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  libraryBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.tealDark,
  },
  refreshBtn: {
    backgroundColor: COLORS.surfaceCard,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  refreshText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.tealPrimary,
  },
  infoBanner: {
    backgroundColor: COLORS.tealSoft,
    borderWidth: 1,
    borderColor: COLORS.tealBorder,
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
  },
  infoBannerText: {
    color: COLORS.tealDark,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 17,
  },
  feedbackBox: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
  },
  feedbackText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: "700",
  },
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  exTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textPrimary,
    flex: 1,
  },
  modeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  modeWear: {
    backgroundColor: COLORS.tealSoft,
    borderColor: COLORS.tealBorder,
  },
  modeWithout: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderStrong,
  },
  modeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  modeWearText: {
    color: COLORS.tealDark,
  },
  modeWithoutText: {
    color: COLORS.slatePrimary,
  },
  setsReps: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.tealPrimary,
    marginTop: 4,
  },
  instructions: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  timerRow: {
    marginTop: 12,
  },
  timerBtn: {
    backgroundColor: COLORS.slatePrimary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  timerBtnActive: {
    backgroundColor: COLORS.warning,
  },
  timerBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  checkHeading: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginTop: 12,
    marginBottom: 6,
  },
  checkRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  setBox: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
  },
  setBoxChecked: {
    backgroundColor: COLORS.tealPrimary,
    borderColor: COLORS.tealPrimary,
  },
  setBoxText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  setBoxTextChecked: {
    color: "#FFFFFF",
  },
});
