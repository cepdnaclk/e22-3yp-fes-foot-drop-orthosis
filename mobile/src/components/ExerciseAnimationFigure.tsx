import React, { useMemo } from "react";
import {
  Image,
  type ImageSourcePropType,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { COLORS } from "../theme/colors";

interface ExerciseAnimationFigureProps {
  presetKey: string;
  title?: string;
  instructions?: string;
  deviceMode: "WEAR_STRIDEX" | "WITHOUT_DEVICE";
}

type ExerciseGifKey =
  | "SEATED_DORSIFLEXION"
  | "GAIT_HEEL_TO_TOE"
  | "RESISTANCE_BAND"
  | "UNASSISTED_WALK"
  | "TOE_TAPS"
  | "STANDING_HEEL_ROCK";

interface ExerciseGifMeta {
  source: ImageSourcePropType;
  caption: string;
}

/* eslint-disable @typescript-eslint/no-require-imports */
const EXERCISE_GIFS: Record<ExerciseGifKey, ExerciseGifMeta> = {
  SEATED_DORSIFLEXION: {
    source: require("../../assets/exercises/seated_dorsiflexion.gif"),
    caption: "Seated Ankle Dorsiflexion — Smooth Lift, 3s Hold & Controlled Lower",
  },
  GAIT_HEEL_TO_TOE: {
    source: require("../../assets/exercises/gait_heel_to_toe.gif"),
    caption: "Heel-to-Toe Strike Sequence — Heel Contact → Midfoot Roll → Toe Push-Off",
  },
  RESISTANCE_BAND: {
    source: require("../../assets/exercises/resistance_band.gif"),
    caption: "Resistance Band Tibialis Pull — Controlled Pull Against Elastic Tension",
  },
  STANDING_HEEL_ROCK: {
    source: require("../../assets/exercises/standing_heel_rock.gif"),
    caption: "Standing Heel Rock — Shift Gently onto Heels & Lift Both Forefeet",
  },
  TOE_TAPS: {
    source: require("../../assets/exercises/toe_taps.gif"),
    caption: "Metronome Toe-Tap Cadence — Anchor Heel & Tap Forefoot Rhythmically",
  },
  UNASSISTED_WALK: {
    source: require("../../assets/exercises/unassisted_walk.gif"),
    caption: "Unassisted Carryover Walk — Natural Swing-Phase Forefoot Clearance",
  },
};
/* eslint-enable @typescript-eslint/no-require-imports */

function resolveGifKey(
  presetKey: string,
  title = "",
  instructions = ""
): ExerciseGifKey {
  switch (presetKey) {
    case "ANKLE_DORSIFLEXION_SEATED":
      return "SEATED_DORSIFLEXION";
    case "HEEL_TO_TOE_GAIT_DRILL":
      return "GAIT_HEEL_TO_TOE";
    case "RESISTANCE_BAND_DORSIFLEXION":
      return "RESISTANCE_BAND";
    case "UNASSISTED_TOE_CLEARANCE":
      return "UNASSISTED_WALK";
    case "TOE_TAPS_CADENCE":
      return "TOE_TAPS";
    case "STANDING_HEEL_ROCK":
      return "STANDING_HEEL_ROCK";
    default: {
      const combined = `${presetKey} ${title} ${instructions}`.toLowerCase();
      if (
        combined.includes("band") ||
        combined.includes("resist") ||
        combined.includes("elastic")
      ) {
        return "RESISTANCE_BAND";
      }
      if (
        combined.includes("stand") ||
        combined.includes("rail") ||
        combined.includes("rock") ||
        combined.includes("balance")
      ) {
        return "STANDING_HEEL_ROCK";
      }
      if (
        combined.includes("tap") ||
        combined.includes("cadence") ||
        combined.includes("metronome") ||
        combined.includes("rhythm")
      ) {
        return "TOE_TAPS";
      }
      if (combined.includes("unassisted") || combined.includes("carryover")) {
        return "UNASSISTED_WALK";
      }
      if (
        combined.includes("walk") ||
        combined.includes("gait") ||
        combined.includes("stride") ||
        combined.includes("heel-to-toe") ||
        combined.includes("step")
      ) {
        return "GAIT_HEEL_TO_TOE";
      }
      return "SEATED_DORSIFLEXION";
    }
  }
}

/**
 * Plays the bundled 3D looping GIF exercise demonstration with an explicit
 * Wear-StrideX / Without-Device instruction banner overlaid directly on the animation.
 */
export function ExerciseAnimationFigure({
  presetKey,
  title,
  instructions,
  deviceMode,
}: ExerciseAnimationFigureProps) {
  const gifKey = useMemo(
    () => resolveGifKey(presetKey, title, instructions),
    [presetKey, title, instructions]
  );

  const meta = EXERCISE_GIFS[gifKey];
  const wearStrideX = deviceMode === "WEAR_STRIDEX";

  return (
    <View style={styles.box}>
      {/* Explicit Device-Wear Instruction Banner Above Animation */}
      <View
        style={[
          styles.deviceStrip,
          wearStrideX ? styles.deviceStripWear : styles.deviceStripWithout,
        ]}
      >
        <Text
          style={[
            styles.deviceStripText,
            wearStrideX
              ? styles.deviceStripTextWear
              : styles.deviceStripTextWithout,
          ]}
        >
          {wearStrideX
            ? "⚡ Device Required: Wear your StrideX Leg Cuff & Shoe Pod"
            : "✓ No Device Needed: Perform without StrideX cuff"}
        </Text>
      </View>

      {/* Looping 3D Animated GIF Stage */}
      <View style={styles.stage}>
        <Image
          source={meta.source}
          style={styles.gifImage}
          resizeMode="cover"
        />

        {/* In-Animation Overlay Pill */}
        <View
          style={[
            styles.inVideoBadge,
            wearStrideX ? styles.inVideoBadgeWear : styles.inVideoBadgeWithout,
          ]}
        >
          <Text style={styles.inVideoBadgeText}>
            {wearStrideX ? "⚡ WEAR STRIDEX CUFF" : "✓ WITHOUT DEVICE"}
          </Text>
        </View>
      </View>

      <Text style={styles.caption}>{meta.caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: "#F8FAFC",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 8,
    marginVertical: 10,
  },
  deviceStrip: {
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
    borderWidth: 1,
  },
  deviceStripWear: {
    backgroundColor: COLORS.tealSoft,
    borderColor: COLORS.tealBorder,
  },
  deviceStripWithout: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderStrong,
  },
  deviceStripText: {
    fontSize: 11.5,
    fontWeight: "800",
    textAlign: "center",
  },
  deviceStripTextWear: {
    color: COLORS.tealDark,
  },
  deviceStripTextWithout: {
    color: COLORS.slatePrimary,
  },
  stage: {
    width: "100%",
    height: 215,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    position: "relative",
  },
  gifImage: {
    width: "100%",
    height: "100%",
  },
  inVideoBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  inVideoBadgeWear: {
    backgroundColor: "rgba(15, 118, 110, 0.92)",
  },
  inVideoBadgeWithout: {
    backgroundColor: "rgba(30, 41, 59, 0.85)",
  },
  inVideoBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  caption: {
    fontSize: 11.5,
    fontWeight: "600",
    color: COLORS.textSecondary,
    textAlign: "center",
    marginTop: 7,
  },
});
