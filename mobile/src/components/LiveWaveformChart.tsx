import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Line, Polyline, Text as SvgText } from "react-native-svg";
import { COLORS } from "../theme/colors";
import type { TelemetryPacket } from "../types/models";

interface LiveWaveformChartProps {
  history: number[];
  latest: TelemetryPacket | null;
}

export function LiveWaveformChart({ history, latest }: LiveWaveformChartProps) {
  const width = 320;
  const height = 130;
  const minDeg = -10;
  const maxDeg = 22;

  const points =
    history.length > 1
      ? history
          .map((deg, idx) => {
            const x = (idx / Math.max(1, history.length - 1)) * (width - 28) + 22;
            const clamped = Math.max(minDeg, Math.min(maxDeg, deg));
            const norm = (clamped - minDeg) / (maxDeg - minDeg);
            const y = height - 18 - norm * (height - 32);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ")
      : `22,${height / 2} ${width - 6},${height / 2}`;

  const zeroNorm = (0 - minDeg) / (maxDeg - minDeg);
  const zeroY = height - 18 - zeroNorm * (height - 32);

  const fsrZones = [
    { label: "Heel", pct: latest?.fsrHeelPct ?? 0, active: latest?.heelStrike },
    { label: "Midfoot", pct: latest?.fsrMidfootPct ?? 0, active: false },
    { label: "Metatarsal", pct: latest?.fsrMetatarsalPct ?? 0, active: false },
    { label: "Toe-Off", pct: latest?.fsrToePct ?? 0, active: latest?.toeOff },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>50 Hz Foot Dorsiflexion (6-DOF IMUs)</Text>
          <Text style={styles.subtitle}>
            Real-time 20-byte Core 0 packet stream
          </Text>
        </View>
        <Text style={styles.liveReadout}>
          {latest ? `${latest.dorsiflexionDeg.toFixed(1)}°` : "— °"}
        </Text>
      </View>

      <View style={styles.svgBox}>
        <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
          <Line
            x1="22"
            y1="16"
            x2={width - 6}
            y2="16"
            stroke="#E2E8F0"
            strokeWidth="1"
          />
          <Line
            x1="22"
            y1={zeroY}
            x2={width - 6}
            y2={zeroY}
            stroke="#94A3B8"
            strokeDasharray="4,4"
            strokeWidth="1"
          />
          <SvgText x="2" y="20" fill="#64748B" fontSize="9">
            20°
          </SvgText>
          <SvgText x="5" y={zeroY + 3} fill="#64748B" fontSize="9">
            0°
          </SvgText>
          <SvgText x="0" y={height - 14} fill="#64748B" fontSize="9">
            -10°
          </SvgText>

          <Polyline
            fill="none"
            stroke={COLORS.tealPrimary}
            strokeWidth="2.5"
            points={points}
          />
        </Svg>
      </View>

      {/* 4-Channel Insole FSR Heel-Strike / Toe-Off Timing Bars */}
      <View style={styles.fsrHeader}>
        <Text style={styles.fsrTitle}>Insole 4-FSR Strike Timing</Text>
        <View style={styles.phaseRow}>
          <View
            style={[
              styles.phaseChip,
              latest?.heelStrike && styles.phaseChipActive,
            ]}
          >
            <Text
              style={[
                styles.phaseText,
                latest?.heelStrike && styles.phaseTextActive,
              ]}
            >
              HEEL STRIKE
            </Text>
          </View>
          <View
            style={[
              styles.phaseChip,
              latest?.toeOff && styles.phaseChipActive,
            ]}
          >
            <Text
              style={[
                styles.phaseText,
                latest?.toeOff && styles.phaseTextActive,
              ]}
            >
              TOE-OFF
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.fsrGrid}>
        {fsrZones.map((z) => (
          <View key={z.label} style={styles.fsrCol}>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: `${Math.min(100, Math.max(4, z.pct))}%`,
                    backgroundColor: z.active
                      ? COLORS.tealPrimary
                      : COLORS.slatePrimary,
                  },
                ]}
              />
            </View>
            <Text style={styles.fsrPct}>{z.pct}%</Text>
            <Text style={styles.fsrLabel}>{z.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  liveReadout: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.tealPrimary,
  },
  svgBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  fsrHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    marginBottom: 8,
  },
  fsrTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  phaseRow: {
    flexDirection: "row",
    gap: 6,
  },
  phaseChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  phaseChipActive: {
    backgroundColor: COLORS.tealSoft,
    borderColor: COLORS.tealPrimary,
  },
  phaseText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.textMuted,
  },
  phaseTextActive: {
    color: COLORS.tealDark,
  },
  fsrGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
  },
  fsrCol: {
    flex: 1,
    alignItems: "center",
  },
  barTrack: {
    width: "100%",
    height: 46,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 8,
    justifyContent: "flex-end",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  barFill: {
    width: "100%",
    borderRadius: 6,
  },
  fsrPct: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  fsrLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
