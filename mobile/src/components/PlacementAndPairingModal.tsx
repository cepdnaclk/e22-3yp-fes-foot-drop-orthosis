import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { COLORS } from "../theme/colors";
import { bleService, type ScannedStrideXDevice } from "../ble/bleManager";

interface PlacementAndPairingModalProps {
  visible: boolean;
  assignedSerial: string;
  affectedLeg: string;
  onClose: () => void;
  onSelectDeviceAndBond: (
    device: ScannedStrideXDevice,
    passkey: string
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function PlacementAndPairingModal({
  visible,
  assignedSerial,
  affectedLeg,
  onClose,
  onSelectDeviceAndBond,
}: PlacementAndPairingModalProps) {
  const [step, setStep] = useState<"GUIDE" | "SCAN_PAIR">("GUIDE");
  const [scanning, setScanning] = useState(false);
  const [scanFinished, setScanFinished] = useState(false);
  const [btIssue, setBtIssue] = useState<string | null>(null);
  const [devices, setDevices] = useState<ScannedStrideXDevice[]>([]);
  const [chosenDevice, setChosenDevice] = useState<ScannedStrideXDevice | null>(
    null
  );
  const [passkey, setPasskey] = useState("");
  const [bonding, setBonding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startBleScan() {
    setError(null);
    setBtIssue(null);
    setDevices([]);
    setChosenDevice(null);
    setScanFinished(false);
    setScanning(true);

    const outcome = await bleService.scanForAssignedDevice(
      assignedSerial,
      (found) => {
        setDevices((prev) => {
          if (prev.some((d) => d.id === found.id)) return prev;
          return [...prev, found];
        });
        setChosenDevice((prev) => prev ?? found);
      }
    );

    setScanning(false);
    setScanFinished(true);
    if (outcome.bluetoothIssue) {
      setBtIssue(outcome.bluetoothIssue);
    }
  }

  async function handleBond() {
    if (!chosenDevice) {
      setError("No StrideX device found to pair. Power on your cuff and scan again.");
      return;
    }
    setError(null);
    setBonding(true);
    const res = await onSelectDeviceAndBond(chosenDevice, passkey);
    setBonding(false);
    if (!res.ok) {
      setError(res.error || "BLE passkey bonding failed.");
      return;
    }
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <View style={styles.headerRow}>
              <Text style={styles.title}>
                {step === "GUIDE"
                  ? "1. Cuff & Shoe Pod Placement Guide"
                  : "2. Scan & Pair StrideX BLE Device"}
              </Text>
              <Pressable onPress={onClose}>
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
            </View>

            {step === "GUIDE" ? (
              <View>
                <Text style={styles.desc}>
                  Prepare your <Text style={styles.bold}>{affectedLeg} LEG</Text>{" "}
                  before scanning for hardware serial{" "}
                  <Text style={styles.mono}>{assignedSerial}</Text>:
                </Text>

                {/* Vector Leg & Foot Placement Illustration */}
                <View style={styles.svgCard}>
                  <Svg width="260" height="190" viewBox="0 0 260 190">
                    <Path
                      d="M95 16 L125 16 L120 132 L162 152 L160 166 L90 166 L92 130 Z"
                      fill="#E2E8F0"
                      stroke="#475569"
                      strokeWidth="2"
                    />
                    <Rect
                      x="89"
                      y="38"
                      width="40"
                      height="26"
                      rx="5"
                      fill="#0F766E"
                    />
                    <Circle cx="109" cy="51" r="4" fill="#CCFBF1" />
                    <Line
                      x1="132"
                      y1="51"
                      x2="165"
                      y2="51"
                      stroke="#0F766E"
                      strokeWidth="1.5"
                    />
                    <SvgText
                      x="168"
                      y="48"
                      fill="#0F766E"
                      fontSize="10"
                      fontWeight="bold"
                    >
                      1. Upper-Shank
                    </SvgText>
                    <SvgText x="168" y="60" fill="#475569" fontSize="9">
                      Cuff + Gel Pads
                    </SvgText>

                    <Rect
                      x="125"
                      y="138"
                      width="24"
                      height="14"
                      rx="4"
                      fill="#1E3A5F"
                    />
                    <Line
                      x1="92"
                      y1="163"
                      x2="158"
                      y2="163"
                      stroke="#D97706"
                      strokeWidth="3"
                    />
                    <Line
                      x1="152"
                      y1="145"
                      x2="172"
                      y2="128"
                      stroke="#1E3A5F"
                      strokeWidth="1.5"
                    />
                    <SvgText
                      x="168"
                      y="120"
                      fill="#1E3A5F"
                      fontSize="10"
                      fontWeight="bold"
                    >
                      2. Forefoot Pod
                    </SvgText>
                    <SvgText x="168" y="132" fill="#475569" fontSize="9">
                      IMU + 4-FSR Insole
                    </SvgText>
                  </Svg>
                </View>

                <View style={styles.stepList}>
                  <Text style={styles.stepItem}>
                    • Moisten carbon-rubber electrode pads and wrap the{" "}
                    <Text style={styles.bold}>Upper-Shank Cuff</Text> 2 cm below
                    the fibular head (outer shin).
                  </Text>
                  <Text style={styles.stepItem}>
                    • Insert the <Text style={styles.bold}>4-FSR Insole</Text> inside
                    your shoe and clip the <Text style={styles.bold}>Forefoot Pod</Text>{" "}
                    securely onto your shoelaces.
                  </Text>
                  <Text style={styles.stepItem}>
                    • Power ON the physical ESP32-S3 leg unit until the Bluetooth LED
                    blinks blue.
                  </Text>
                </View>

                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => {
                    setStep("SCAN_PAIR");
                    startBleScan();
                  }}
                >
                  <Text style={styles.primaryBtnText}>
                    Next: Scan for StrideX Device
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View>
                <View style={styles.serialCheckBox}>
                  <Text style={styles.serialLabel}>ASSIGNED HARDWARE SERIAL</Text>
                  <Text style={styles.serialValue}>{assignedSerial}</Text>
                </View>

                {error && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <View style={styles.scanHeader}>
                  <Text style={styles.sectionHeading}>Bluetooth Scan Results</Text>
                  <Pressable onPress={startBleScan} disabled={scanning}>
                    <Text style={styles.rescanText}>
                      {scanning ? "Scanning..." : "Scan Again"}
                    </Text>
                  </Pressable>
                </View>

                {scanning ? (
                  <View style={styles.loadingBox}>
                    <ActivityIndicator color={COLORS.tealPrimary} />
                    <Text style={styles.loadingText}>
                      Scanning nearby Bluetooth devices for {assignedSerial}...
                    </Text>
                  </View>
                ) : scanFinished && devices.length === 0 ? (
                  <View style={styles.notFoundBox}>
                    <Text style={styles.notFoundTitle}>Device Not Found</Text>
                    <Text style={styles.notFoundDesc}>
                      {btIssue ||
                        `No StrideX hardware unit (${assignedSerial}) was found nearby. Make sure the physical ESP32-S3 leg cuff is powered ON, within Bluetooth range, and Bluetooth is enabled on your phone.`}
                    </Text>
                    <Pressable
                      style={styles.rescanBtn}
                      onPress={startBleScan}
                    >
                      <Text style={styles.rescanBtnText}>Scan Again</Text>
                    </Pressable>
                  </View>
                ) : (
                  devices.map((dev) => {
                    const selected = chosenDevice?.id === dev.id;
                    const matchesSerial =
                      dev.serial.toUpperCase() === assignedSerial.toUpperCase();
                    return (
                      <Pressable
                        key={dev.id}
                        onPress={() => setChosenDevice(dev)}
                        style={[
                          styles.deviceRow,
                          selected && styles.deviceRowSelected,
                        ]}
                      >
                        <View>
                          <Text style={styles.deviceName}>{dev.name}</Text>
                          <Text style={styles.deviceSub}>
                            RSSI {dev.rssi} dBm •{" "}
                            {matchesSerial
                              ? "Serial Verified ✓"
                              : "Unassigned Serial"}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.radioOuter,
                            selected && styles.radioOuterSelected,
                          ]}
                        />
                      </Pressable>
                    );
                  })
                )}

                {devices.length > 0 && chosenDevice && (
                  <View>
                    <Text style={styles.label}>6-Digit BLE Pairing Passkey</Text>
                    <TextInput
                      style={styles.passkeyInput}
                      value={passkey}
                      onChangeText={(t) =>
                        setPasskey(t.replace(/\D/g, "").slice(0, 6))
                      }
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="••••••"
                    />
                    <Text style={styles.helperText}>
                      Enter the 6-digit passkey printed on your physical StrideX cuff
                      card.
                    </Text>
                  </View>
                )}

                <View style={styles.btnRow}>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => setStep("GUIDE")}
                  >
                    <Text style={styles.secondaryBtnText}>Back to Guide</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.flexPrimaryBtn,
                      (bonding || !chosenDevice || devices.length === 0) &&
                        styles.flexPrimaryBtnDisabled,
                    ]}
                    onPress={handleBond}
                    disabled={bonding || !chosenDevice || devices.length === 0}
                  >
                    <Text style={styles.primaryBtnText}>
                      {bonding
                        ? "Connecting..."
                        : chosenDevice
                          ? "Pair & Connect Device"
                          : "No Device Found"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.68)",
    justifyContent: "center",
    padding: 16,
  },
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 20,
    padding: 20,
    maxHeight: "92%",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.textPrimary,
    flex: 1,
  },
  closeText: {
    fontSize: 18,
    color: COLORS.textMuted,
    paddingLeft: 10,
  },
  desc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  bold: {
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  mono: {
    fontWeight: "700",
    color: COLORS.tealDark,
  },
  svgCard: {
    alignItems: "center",
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    marginVertical: 12,
  },
  stepList: {
    gap: 8,
    marginBottom: 14,
  },
  stepItem: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  serialCheckBox: {
    backgroundColor: COLORS.tealSoft,
    borderWidth: 1,
    borderColor: COLORS.tealBorder,
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    marginBottom: 14,
  },
  serialLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.tealDark,
  },
  serialValue: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  scanHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  rescanText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.tealPrimary,
  },
  loadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    flex: 1,
  },
  notFoundBox: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginVertical: 6,
  },
  notFoundTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.dangerDark,
    marginBottom: 6,
  },
  notFoundDesc: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    textAlign: "center",
    lineHeight: 18,
  },
  rescanBtn: {
    marginTop: 12,
    backgroundColor: COLORS.slatePrimary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  rescanBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "700",
  },
  deviceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    backgroundColor: "#FFFFFF",
  },
  deviceRowSelected: {
    borderColor: COLORS.tealPrimary,
    backgroundColor: COLORS.tealSoft,
  },
  deviceName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  deviceSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
  },
  radioOuterSelected: {
    borderColor: COLORS.tealPrimary,
    backgroundColor: COLORS.tealPrimary,
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
    marginTop: 10,
    marginBottom: 6,
  },
  passkeyInput: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 8,
    textAlign: "center",
    color: COLORS.textPrimary,
  },
  helperText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 5,
  },
  primaryBtn: {
    backgroundColor: COLORS.tealPrimary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  flexPrimaryBtn: {
    flex: 1,
    backgroundColor: COLORS.tealPrimary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  flexPrimaryBtnDisabled: {
    backgroundColor: "#94A3B8",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  btnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: COLORS.dangerDark,
    fontSize: 12,
    fontWeight: "600",
  },
});
