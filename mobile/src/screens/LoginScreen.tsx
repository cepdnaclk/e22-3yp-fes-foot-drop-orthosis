import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { COLORS } from "../theme/colors";
import type { MobileAuthSession } from "../types/models";
import {
  lookupPatientRecoveryEmail,
  mobileLogin,
  resetPatientPassword,
  sendPatientRecoveryCode,
  verifyPatientRecoveryCode,
} from "../services/api";
import {
  DEFAULT_API_BASE_URL,
  getApiBaseUrl,
  setApiBaseUrl,
} from "../services/storage";

interface LoginScreenProps {
  onAuthenticated: (session: MobileAuthSession, plainPasswordUsed: string) => void;
}

type RecoveryStep = "LOOKUP" | "CONFIRM_MASKED" | "VERIFY_CODE" | "NEW_PASSWORD";

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Server URL config drawer
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(DEFAULT_API_BASE_URL);

  // Two-Step Masked-Email Forgot Password Popup state
  const [recOpen, setRecOpen] = useState(false);
  const [recStep, setRecStep] = useState<RecoveryStep>("LOOKUP");
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recUsername, setRecUsername] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [recCode, setRecCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    getApiBaseUrl().then(setServerUrl);
  }, []);

  async function handleSignIn() {
    if (!username.trim() || !password) {
      setError("Please enter your Operator-issued username and password.");
      return;
    }
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      await setApiBaseUrl(serverUrl);
      const session = await mobileLogin(username, password);
      onAuthenticated(session, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  async function runLookup(targetUser: string) {
    if (!targetUser.trim()) {
      setRecError("Please enter your username.");
      return;
    }
    setRecError(null);
    setRecLoading(true);
    try {
      await setApiBaseUrl(serverUrl);
      const res = await lookupPatientRecoveryEmail(targetUser);
      setMaskedEmail(res.maskedEmail);
      setRecStep("CONFIRM_MASKED");
    } catch (err) {
      setRecError(
        err instanceof Error ? err.message : "Could not look up recovery email."
      );
    } finally {
      setRecLoading(false);
    }
  }

  function openForgotPasswordPopup() {
    setRecError(null);
    setRecCode("");
    setNewPassword("");
    setConfirmPassword("");
    setMaskedEmail("");
    const pre = username.trim();
    setRecUsername(pre);
    setRecOpen(true);
    if (pre) {
      setRecStep("LOOKUP");
      runLookup(pre);
    } else {
      setRecStep("LOOKUP");
    }
  }

  async function handleConfirmSendEmail() {
    setRecError(null);
    setRecLoading(true);
    try {
      const res = await sendPatientRecoveryCode(recUsername);
      if (res.maskedEmail) setMaskedEmail(res.maskedEmail);
      setRecStep("VERIFY_CODE");
    } catch (err) {
      setRecError(
        err instanceof Error ? err.message : "Failed to send verification code."
      );
    } finally {
      setRecLoading(false);
    }
  }

  async function handleVerifySixDigitCode() {
    if (recCode.trim().length !== 6) {
      setRecError("Enter the 6-digit verification code from your email.");
      return;
    }
    setRecError(null);
    setRecLoading(true);
    try {
      await verifyPatientRecoveryCode(recUsername, recCode);
      setRecStep("NEW_PASSWORD");
    } catch (err) {
      setRecError(
        err instanceof Error ? err.message : "Invalid or expired code."
      );
    } finally {
      setRecLoading(false);
    }
  }

  async function handleSaveRecoveredPassword() {
    if (newPassword !== confirmPassword) {
      setRecError("New password and confirmation do not match.");
      return;
    }
    setRecError(null);
    setRecLoading(true);
    try {
      const res = await resetPatientPassword(recUsername, recCode, newPassword);
      setUsername(res.username || recUsername);
      setPassword("");
      setNotice(res.message);
      setRecOpen(false);
    } catch (err) {
      setRecError(
        err instanceof Error ? err.message : "Failed to update password."
      );
    } finally {
      setRecLoading(false);
    }
  }

  const hasLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasNum = /[0-9]/.test(newPassword);
  const hasSpec = /[^A-Za-z0-9]/.test(newPassword);

  return (
    <KeyboardAvoidingView
      style={styles.outer}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandBox}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoPulse}>SX</Text>
          </View>
          <Text style={styles.brandTitle}>StrideX Patient Companion</Text>
          <Text style={styles.brandSub}>
            Smart FES Rehabilitation &amp; BLE Gait Telemetry
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardHeading}>Patient Sign In</Text>
          </View>

          {notice && (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          )}

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder="Enter username issued by Clinic Operator"
            placeholderTextColor={COLORS.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
          />

          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              (loading || pressed) && styles.btnPressed,
            ]}
            onPress={handleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Sign In</Text>
            )}
          </Pressable>

          <Pressable style={styles.forgotLink} onPress={openForgotPasswordPopup}>
            <Text style={styles.forgotLinkText}>Forgot password?</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => setShowServerConfig((s) => !s)}
            style={styles.serverToggle}
          >
            <Text style={styles.serverToggleText}>
              {showServerConfig ? "Hide Cloud Server URL" : "Cloud Server Settings"}
            </Text>
          </Pressable>

          {showServerConfig && (
            <View style={styles.serverBox}>
              <Text style={styles.serverHelp}>
                Shared StrideX Backend URL (Vercel or local LAN IP):
              </Text>
              <TextInput
                style={styles.serverInput}
                value={serverUrl}
                onChangeText={setServerUrl}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="https://web-application-3yp.vercel.app"
              />
            </View>
          )}
        </View>

        <Text style={styles.footerNote}>
          Synchronized with the StrideX Clinician Web Portal &amp; encrypted PostgreSQL
          database.
        </Text>
      </ScrollView>

      {/* Two-Step Masked-Email Forgot Password Popup */}
      <Modal
        visible={recOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRecOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {recStep === "NEW_PASSWORD"
                  ? "Set New Password"
                  : "Patient Password Recovery"}
              </Text>
              <Pressable onPress={() => setRecOpen(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </Pressable>
            </View>

            {recError && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{recError}</Text>
              </View>
            )}

            {recStep === "LOOKUP" && (
              <View>
                <Text style={styles.modalDesc}>
                  Enter your patient username to locate your registered recovery email
                  address.
                </Text>
                <Text style={styles.label}>Username</Text>
                <TextInput
                  style={styles.input}
                  value={recUsername}
                  onChangeText={setRecUsername}
                  placeholder="e.g., patient.arjun"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.modalBtnRow}>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => setRecOpen(false)}
                  >
                    <Text style={styles.secondaryBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={styles.flexPrimaryBtn}
                    onPress={() => runLookup(recUsername)}
                    disabled={recLoading}
                  >
                    <Text style={styles.primaryBtnText}>
                      {recLoading ? "Checking..." : "Find Recovery Email"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {recStep === "CONFIRM_MASKED" && (
              <View>
                <Text style={styles.modalDesc}>
                  Send a 6-digit password recovery verification code to the email
                  registered for <Text style={styles.monoBold}>{recUsername}</Text>?
                </Text>

                <View style={styles.maskedEmailCard}>
                  <Text style={styles.maskedEmailLabel}>REGISTERED RECOVERY EMAIL</Text>
                  <Text style={styles.maskedEmailValue}>{maskedEmail}</Text>
                </View>

                <View style={styles.modalBtnRow}>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => setRecOpen(false)}
                  >
                    <Text style={styles.secondaryBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={styles.flexPrimaryBtn}
                    onPress={handleConfirmSendEmail}
                    disabled={recLoading}
                  >
                    <Text style={styles.primaryBtnText}>
                      {recLoading ? "Sending..." : "Yes, Send Recovery Code"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {recStep === "VERIFY_CODE" && (
              <View>
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeText}>
                    6-digit code sent to {maskedEmail}. Enter it below to unlock
                    password reset.
                  </Text>
                </View>

                <Text style={styles.label}>6-Digit Verification Code</Text>
                <TextInput
                  style={styles.codeInput}
                  value={recCode}
                  onChangeText={(t) => setRecCode(t.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  keyboardType="number-pad"
                  maxLength={6}
                />

                <View style={styles.modalBtnRow}>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => setRecOpen(false)}
                  >
                    <Text style={styles.secondaryBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={styles.flexPrimaryBtn}
                    onPress={handleVerifySixDigitCode}
                    disabled={recLoading || recCode.length < 6}
                  >
                    <Text style={styles.primaryBtnText}>
                      {recLoading ? "Verifying..." : "Verify Code"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {recStep === "NEW_PASSWORD" && (
              <View>
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeText}>
                    Code verified! Create your new strong password below.
                  </Text>
                </View>

                <Text style={styles.label}>New Password</Text>
                <TextInput
                  style={styles.input}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Enter new password"
                  secureTextEntry
                />

                <Text style={styles.label}>Confirm New Password</Text>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Repeat new password"
                  secureTextEntry
                />

                <View style={styles.policyBox}>
                  <Text style={hasLen ? styles.policyOk : styles.policyPending}>
                    • 8+ chars
                  </Text>
                  <Text style={hasUpper ? styles.policyOk : styles.policyPending}>
                    • Uppercase
                  </Text>
                  <Text style={hasLower ? styles.policyOk : styles.policyPending}>
                    • Lowercase
                  </Text>
                  <Text style={hasNum ? styles.policyOk : styles.policyPending}>
                    • Number
                  </Text>
                  <Text style={hasSpec ? styles.policyOk : styles.policyPending}>
                    • Symbol
                  </Text>
                </View>

                <Pressable
                  style={styles.primaryBtn}
                  onPress={handleSaveRecoveredPassword}
                  disabled={recLoading}
                >
                  <Text style={styles.primaryBtnText}>
                    {recLoading ? "Updating..." : "Save New Password"}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  brandBox: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: COLORS.tealPrimary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  logoPulse: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 1,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  brandSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  cardHeading: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  roleBadge: {
    backgroundColor: COLORS.tealSoft,
    borderWidth: 1,
    borderColor: COLORS.tealBorder,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.tealDark,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  primaryBtn: {
    backgroundColor: COLORS.tealPrimary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 18,
  },
  flexPrimaryBtn: {
    flex: 1,
    backgroundColor: COLORS.tealPrimary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
  },
  btnPressed: {
    opacity: 0.8,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: "center",
    backgroundColor: COLORS.surfaceMuted,
  },
  secondaryBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  forgotLink: {
    marginTop: 14,
    alignItems: "center",
  },
  forgotLinkText: {
    color: COLORS.tealPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16,
  },
  serverToggle: {
    alignItems: "center",
  },
  serverToggleText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  serverBox: {
    marginTop: 10,
    padding: 12,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  serverHelp: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  serverInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  footerNote: {
    textAlign: "center",
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 18,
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
    fontSize: 13,
    fontWeight: "600",
  },
  noticeBox: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  noticeText: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: "600",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  closeBtn: {
    fontSize: 18,
    color: COLORS.textMuted,
    paddingHorizontal: 6,
  },
  modalDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginBottom: 8,
  },
  monoBold: {
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  maskedEmailCard: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    marginVertical: 12,
  },
  maskedEmailLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  maskedEmailValue: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  codeInput: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingVertical: 14,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 8,
    textAlign: "center",
    color: COLORS.textPrimary,
  },
  policyBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    padding: 10,
    borderRadius: 10,
    marginTop: 12,
  },
  policyOk: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.success,
  },
  policyPending: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
