import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { COLORS } from "../theme/colors";
import type { MobileAccountInfo, PatientProfile } from "../types/models";
import { flushOfflineQueue, updateMobileAccount } from "../services/api";
import { getApiBaseUrl, setApiBaseUrl } from "../services/storage";

interface AccountSecurityScreenProps {
  patient: PatientProfile;
  account: MobileAccountInfo;
  offlineQueueCount: number;
  onCredentialsUpdated: (updated: {
    token: string;
    account: MobileAccountInfo;
  }) => void;
  onQueueFlushed: () => Promise<void>;
  onSignOut: () => void;
}

export function AccountSecurityScreen({
  patient,
  account,
  offlineQueueCount,
  onCredentialsUpdated,
  onQueueFlushed,
  onSignOut,
}: AccountSecurityScreenProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState(account.username);
  const [newEmail, setNewEmail] = useState(account.email || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [serverUrl, setServerUrl] = useState("");
  const [flushing, setFlushing] = useState(false);

  useEffect(() => {
    setNewUsername(account.username);
    setNewEmail(account.email || "");
    getApiBaseUrl().then(setServerUrl);
  }, [account]);

  const hasLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasNum = /[0-9]/.test(newPassword);
  const hasSpec = /[^A-Za-z0-9]/.test(newPassword);

  async function handleSaveAccount() {
    setError(null);
    setSuccess(null);

    if (!currentPassword) {
      setError("Enter your current password to modify account credentials.");
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await updateMobileAccount({
        currentPassword,
        newUsername:
          newUsername.trim().toLowerCase() !== account.username
            ? newUsername.trim().toLowerCase()
            : undefined,
        newEmail:
          newEmail.trim().toLowerCase() &&
          newEmail.trim().toLowerCase() !== (account.email || "")
            ? newEmail.trim().toLowerCase()
            : undefined,
        newPassword: newPassword || undefined,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(res.message);
      onCredentialsUpdated({
        token: res.token,
        account: res.account,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update account."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleManualFlush() {
    setFlushing(true);
    setError(null);
    setSuccess(null);
    try {
      await setApiBaseUrl(serverUrl);
      const res = await flushOfflineQueue();
      await onQueueFlushed();
      setSuccess(
        `Cloud sync complete (${res.flushedSessions} session(s), ${res.flushedExercises} exercise(s) uploaded).`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Offline queue sync failed — will retry automatically."
      );
    } finally {
      setFlushing(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Linked Clinical Profile Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Linked Clinical Profile</Text>
        <View style={styles.infoRow}>
          <Text style={styles.infoKey}>Patient ID</Text>
          <Text style={styles.infoVal}>{patient.patientCode}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoKey}>Full Name</Text>
          <Text style={styles.infoVal}>
            {patient.fullName} ({patient.age} yrs • {patient.affectedLeg} Leg)
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoKey}>Assigned Doctor</Text>
          <Text style={styles.infoVal}>
            {patient.doctor.fullName} ({patient.doctor.doctorCode})
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoKey}>Bound Hardware Serial</Text>
          <Text style={styles.infoValMono}>{patient.deviceSerial}</Text>
        </View>
      </View>

      {/* In-App Username, Recovery Email & Password Update */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Account &amp; Security Settings</Text>
        <Text style={styles.cardSub}>
          Updates your login credentials directly in the shared StrideX PostgreSQL
          database.
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {success && (
          <View style={styles.okBox}>
            <Text style={styles.okText}>{success}</Text>
          </View>
        )}

        <Text style={styles.label}>Current Password *</Text>
        <TextInput
          style={styles.input}
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Enter current password"
          secureTextEntry
        />

        <Text style={styles.label}>Username</Text>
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

        <Text style={styles.label}>New Password (Optional)</Text>
        <TextInput
          style={styles.input}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="Leave blank to keep current password"
          secureTextEntry
        />

        {newPassword.length > 0 && (
          <>
            <Text style={styles.label}>Confirm New Password</Text>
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
          </>
        )}

        <Pressable
          style={styles.primaryBtn}
          onPress={handleSaveAccount}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Save Account Changes</Text>
          )}
        </Pressable>
      </View>

      {/* Cloud Sync & Offline Queue Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Cloud Backend &amp; Offline Sync</Text>
        <Text style={styles.label}>Backend Server URL</Text>
        <TextInput
          style={styles.input}
          value={serverUrl}
          onChangeText={setServerUrl}
          autoCapitalize="none"
          placeholder="https://web-application-3yp.vercel.app"
        />

        <Pressable
          style={styles.syncBtn}
          onPress={handleManualFlush}
          disabled={flushing}
        >
          <Text style={styles.syncBtnText}>
            {flushing
              ? "Syncing..."
              : `Save URL & Flush Offline Queue (${offlineQueueCount} pending)`}
          </Text>
        </Pressable>

        <Pressable style={styles.signOutBtn} onPress={onSignOut}>
          <Text style={styles.signOutText}>Sign Out of StrideX Mobile</Text>
        </Pressable>
      </View>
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
    paddingBottom: 36,
  },
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  cardSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 3,
    marginBottom: 10,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  infoKey: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  infoVal: {
    fontSize: 13,
    color: COLORS.textPrimary,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },
  infoValMono: {
    fontSize: 13,
    color: COLORS.tealDark,
    fontWeight: "800",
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
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  policyBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    padding: 10,
    borderRadius: 10,
    marginTop: 10,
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
  primaryBtn: {
    backgroundColor: COLORS.tealPrimary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 16,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  syncBtn: {
    backgroundColor: COLORS.slatePrimary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 12,
  },
  syncBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  signOutBtn: {
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 14,
  },
  signOutText: {
    color: COLORS.dangerDark,
    fontSize: 14,
    fontWeight: "700",
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
  },
  errorText: {
    color: COLORS.dangerDark,
    fontSize: 12,
    fontWeight: "600",
  },
  okBox: {
    backgroundColor: COLORS.successSoft,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 10,
    padding: 10,
    marginTop: 8,
  },
  okText: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: "700",
  },
});
