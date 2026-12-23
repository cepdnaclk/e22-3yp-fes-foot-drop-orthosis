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
import { COLORS } from "../theme/colors";
import { updateMobileAccount } from "../services/api";
import type { MobileAccountInfo } from "../types/models";

interface FirstLoginPasswordModalProps {
  visible: boolean;
  currentUsername: string;
  currentEmail: string | null;
  initialTemporaryPassword: string;
  onCompleted: (updated: {
    token: string;
    account: MobileAccountInfo;
  }) => void;
}

/**
 * Mandatory popup displayed automatically the very first time a patient logs in
 * using the Operator-issued temporary credentials (`mustChangePassword === true`).
 * Allows customizing username, confirming recovery email, and setting a strong personal password.
 */
export function FirstLoginPasswordModal({
  visible,
  currentUsername,
  currentEmail,
  initialTemporaryPassword,
  onCompleted,
}: FirstLoginPasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState(initialTemporaryPassword);
  const [newUsername, setNewUsername] = useState(currentUsername);
  const [newEmail, setNewEmail] = useState(currentEmail || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasNum = /[0-9]/.test(newPassword);
  const hasSpec = /[^A-Za-z0-9]/.test(newPassword);

  async function handleSave() {
    setError(null);
    if (!newPassword) {
      setError("Please set a new personal password to replace your temporary password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await updateMobileAccount({
        currentPassword: currentPassword || initialTemporaryPassword,
        newUsername:
          newUsername.trim().toLowerCase() !== currentUsername
            ? newUsername.trim().toLowerCase()
            : undefined,
        newEmail:
          newEmail.trim().toLowerCase() &&
          newEmail.trim().toLowerCase() !== (currentEmail || "")
            ? newEmail.trim().toLowerCase()
            : undefined,
        newPassword,
      });

      onCompleted({
        token: res.token,
        account: res.account,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update your password."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Update Your Temporary Password</Text>
            <Text style={styles.subtitle}>
              Your account was provisioned by a Clinic Operator. For your security,
              please set a personal password (and optionally customize your username).
            </Text>

            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {!initialTemporaryPassword && (
              <>
                <Text style={styles.label}>Current Temporary Password *</Text>
                <TextInput
                  style={styles.input}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder="Enter temporary password"
                  secureTextEntry
                />
              </>
            )}

            <Text style={styles.label}>Customize Username</Text>
            <TextInput
              style={styles.input}
              value={newUsername}
              onChangeText={setNewUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Enter preferred username"
            />

            <Text style={styles.label}>Recovery Email (for Forgot Password)</Text>
            <TextInput
              style={styles.input}
              value={newEmail}
              onChangeText={(t) => setNewEmail(t.toLowerCase())}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="patient@email.com"
            />

            <Text style={styles.label}>New Personal Password *</Text>
            <TextInput
              style={styles.input}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Strong password"
              secureTextEntry
            />

            <Text style={styles.label}>Confirm New Password *</Text>
            <TextInput
              style={styles.input}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repeat new password"
              secureTextEntry
            />

            <View style={styles.policyBox}>
              <Text style={hasLen ? styles.policyOk : styles.policyMuted}>
                • 8+ chars
              </Text>
              <Text style={hasUpper ? styles.policyOk : styles.policyMuted}>
                • Uppercase
              </Text>
              <Text style={hasLower ? styles.policyOk : styles.policyMuted}>
                • Lowercase
              </Text>
              <Text style={hasNum ? styles.policyOk : styles.policyMuted}>
                • Number
              </Text>
              <Text style={hasSpec ? styles.policyOk : styles.policyMuted}>
                • Symbol
              </Text>
            </View>

            <Pressable
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save &amp; Continue to StrideX</Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    justifyContent: "center",
    padding: 18,
  },
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 20,
    padding: 22,
    maxHeight: "90%",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.tealSoft,
    borderWidth: 1,
    borderColor: COLORS.tealBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.tealDark,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textPrimary,
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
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
  policyMuted: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  saveBtn: {
    backgroundColor: COLORS.tealPrimary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 18,
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  errorText: {
    color: COLORS.dangerDark,
    fontSize: 13,
    fontWeight: "600",
  },
});
