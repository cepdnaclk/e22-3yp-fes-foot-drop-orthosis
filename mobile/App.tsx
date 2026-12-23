import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { COLORS } from "./src/theme/colors";
import type { MobileAccountInfo, MobileAuthSession } from "./src/types/models";
import {
  cacheAuthSession,
  clearAuthSession,
  getOfflineSessions,
  loadCachedAuthSession,
} from "./src/services/storage";
import { fetchCloudSync, flushOfflineQueue, mobileLogout } from "./src/services/api";
import { bleService } from "./src/ble/bleManager";
import { LoginScreen } from "./src/screens/LoginScreen";
import { FirstLoginPasswordModal } from "./src/components/FirstLoginPasswordModal";
import { TelemetryDashboardScreen } from "./src/screens/TelemetryDashboardScreen";
import { ExercisesScreen } from "./src/screens/ExercisesScreen";
import { AccountSecurityScreen } from "./src/screens/AccountSecurityScreen";

type MainTab = "TELEMETRY" | "EXERCISES" | "ACCOUNT";

export default function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<MobileAuthSession | null>(null);
  const [loginPasswordUsed, setLoginPasswordUsed] = useState("");
  const [activeTab, setActiveTab] = useState<MainTab>("TELEMETRY");
  const [offlineCount, setOfflineCount] = useState(0);

  const refreshOfflineCount = useCallback(async () => {
    const list = await getOfflineSessions();
    setOfflineCount(list.length);
  }, []);

  const syncWithCloud = useCallback(async () => {
    if (!session) return;
    try {
      await flushOfflineQueue();
      const synced = await fetchCloudSync();
      const nextSession: MobileAuthSession = {
        ...session,
        activePrescription: synced.activePrescription,
        exercises: synced.exercises,
      };
      setSession(nextSession);
      await cacheAuthSession(nextSession);
      await refreshOfflineCount();
    } catch {
      // Offline resilient: keep cached prescription & exercises active
      await refreshOfflineCount();
    }
  }, [session, refreshOfflineCount]);

  useEffect(() => {
    (async () => {
      const cached = await loadCachedAuthSession();
      if (cached) {
        setSession(cached);
      }
      await refreshOfflineCount();
      setBooting(false);
    })();
  }, [refreshOfflineCount]);

  // Background 10-second cloud prescription & offline-queue sync loop (Plan §2)
  useEffect(() => {
    if (!session) return;
    const interval = setInterval(() => {
      syncWithCloud();
    }, 10000);
    return () => clearInterval(interval);
  }, [session, syncWithCloud]);

  async function handleAuthenticated(
    newSession: MobileAuthSession,
    plainPasswordUsed: string
  ) {
    setLoginPasswordUsed(plainPasswordUsed);
    setSession(newSession);
    await cacheAuthSession(newSession);
    await refreshOfflineCount();
  }

  async function handleCredentialsUpdated(updated: {
    token: string;
    account: MobileAccountInfo;
  }) {
    if (!session) return;
    const next: MobileAuthSession = {
      ...session,
      token: updated.token,
      mustChangePassword: false,
      account: updated.account,
    };
    setLoginPasswordUsed("");
    setSession(next);
    await cacheAuthSession(next);
  }

  async function handleSignOut() {
    await mobileLogout();
    await bleService.disconnect();
    await clearAuthSession();
    setSession(null);
    setLoginPasswordUsed("");
    setActiveTab("TELEMETRY");
  }

  if (booting) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.bootBox}>
          <ActivityIndicator size="large" color={COLORS.tealPrimary} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!session) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.root}>
          <StatusBar style="dark" />
          <LoginScreen onAuthenticated={handleAuthenticated} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const safeAccount: MobileAccountInfo = session.account ?? {
    username: session.patient.patientCode.toLowerCase(),
    email: null,
    maskedEmail: null,
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />

      {/* Top Clinical App Bar */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <View style={styles.logoSmall}>
            <Text style={styles.logoSmallText}>SX</Text>
          </View>
          <View>
            <Text style={styles.topTitle}>{session.patient.fullName}</Text>
            <Text style={styles.topSub}>
              {session.patient.patientCode} •{" "}
              {session.patient.doctor.fullName}
            </Text>
          </View>
        </View>

        <View style={styles.rxPill}>
          <Text style={styles.rxPillText}>
            {session.activePrescription
              ? `${session.activePrescription.targetCurrentMa}mA • ${session.activePrescription.pulseWidthUs}µs`
              : "No Rx"}
          </Text>
        </View>
      </View>

      {/* Active Screen */}
      <View style={styles.body}>
        {activeTab === "TELEMETRY" && (
          <TelemetryDashboardScreen
            patient={session.patient}
            prescription={session.activePrescription}
            offlineQueueCount={offlineCount}
            onRefreshSync={syncWithCloud}
            onQueueCountChanged={refreshOfflineCount}
          />
        )}

        {activeTab === "EXERCISES" && (
          <ExercisesScreen
            exercises={session.exercises}
            onRefreshSync={syncWithCloud}
            onLocalExerciseIncrement={(exerciseId) => {
              setSession((prev) =>
                prev
                  ? {
                      ...prev,
                      exercises: prev.exercises.map((e) =>
                        e.id === exerciseId
                          ? { ...e, completedCount: e.completedCount + 1 }
                          : e
                      ),
                    }
                  : prev
              );
            }}
          />
        )}

        {activeTab === "ACCOUNT" && (
          <AccountSecurityScreen
            patient={session.patient}
            account={safeAccount}
            offlineQueueCount={offlineCount}
            onCredentialsUpdated={handleCredentialsUpdated}
            onQueueFlushed={refreshOfflineCount}
            onSignOut={handleSignOut}
          />
        )}
      </View>

      {/* Bottom Accessible Tab Navigation */}
      <View style={styles.tabBar}>
        <Pressable
          style={[
            styles.tabItem,
            activeTab === "TELEMETRY" && styles.tabItemActive,
          ]}
          onPress={() => setActiveTab("TELEMETRY")}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === "TELEMETRY" && styles.tabLabelActive,
            ]}
          >
            50 Hz Gait &amp; FES
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.tabItem,
            activeTab === "EXERCISES" && styles.tabItemActive,
          ]}
          onPress={() => setActiveTab("EXERCISES")}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === "EXERCISES" && styles.tabLabelActive,
            ]}
          >
            Exercises ({session.exercises.length})
          </Text>
        </Pressable>

        <Pressable
          style={[
            styles.tabItem,
            activeTab === "ACCOUNT" && styles.tabItemActive,
          ]}
          onPress={() => setActiveTab("ACCOUNT")}
        >
          <Text
            style={[
              styles.tabLabel,
              activeTab === "ACCOUNT" && styles.tabLabelActive,
            ]}
          >
            Account &amp; Security
          </Text>
        </Pressable>
      </View>

      {/* Mandatory First-Time Login Popup when Operator issued temporary password */}
      <FirstLoginPasswordModal
        visible={Boolean(session.mustChangePassword)}
        currentUsername={safeAccount.username}
        currentEmail={safeAccount.email}
        initialTemporaryPassword={loginPasswordUsed}
        onCompleted={handleCredentialsUpdated}
      />
    </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
  },
  bootBox: {
    flex: 1,
    backgroundColor: COLORS.bgCanvas,
    alignItems: "center",
    justifyContent: "center",
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCard,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoSmall: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.tealPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  logoSmallText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  topTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  topSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  rxPill: {
    backgroundColor: COLORS.tealSoft,
    borderWidth: 1,
    borderColor: COLORS.tealBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  rxPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.tealDark,
  },
  body: {
    flex: 1,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceCard,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  tabItemActive: {
    backgroundColor: COLORS.tealSoft,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: COLORS.tealDark,
  },
});
