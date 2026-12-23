import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MobileAuthSession, SessionUploadPayload } from "../types/models";

const TOKEN_KEY = "stridex_jwt_token";
const SESSION_CACHE_KEY = "stridex_cached_session_v1";
const OFFLINE_SESSIONS_KEY = "stridex_offline_sessions_v1";
const OFFLINE_EXERCISES_KEY = "stridex_offline_exercises_v1";
const API_BASE_URL_KEY = "stridex_api_base_url_v1";
const PAIRED_SERIAL_KEY = "stridex_paired_device_serial_v1";

export const DEFAULT_API_BASE_URL = "https://web-application-3yp.vercel.app";

export async function saveSecureToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function getSecureToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(TOKEN_KEY);
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearSecureToken(): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function getApiBaseUrl(): Promise<string> {
  const saved = await AsyncStorage.getItem(API_BASE_URL_KEY);
  return saved ? saved.replace(/\/+$/, "") : DEFAULT_API_BASE_URL;
}

export async function setApiBaseUrl(url: string): Promise<string> {
  const cleaned = url.trim().replace(/\/+$/, "") || DEFAULT_API_BASE_URL;
  await AsyncStorage.setItem(API_BASE_URL_KEY, cleaned);
  return cleaned;
}

export async function cacheAuthSession(session: MobileAuthSession): Promise<void> {
  await saveSecureToken(session.token);
  const withoutToken = { ...session, token: "" };
  await AsyncStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(withoutToken));
}

export async function loadCachedAuthSession(): Promise<MobileAuthSession | null> {
  const [token, raw] = await Promise.all([
    getSecureToken(),
    AsyncStorage.getItem(SESSION_CACHE_KEY),
  ]);
  if (!token || !raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<MobileAuthSession>;
    if (!parsed.patient) return null;
    return {
      token,
      mustChangePassword: Boolean(parsed.mustChangePassword),
      account: parsed.account ?? {
        username: parsed.patient.patientCode?.toLowerCase() || "patient",
        email: null,
        maskedEmail: null,
      },
      patient: parsed.patient,
      activePrescription: parsed.activePrescription ?? null,
      exercises: Array.isArray(parsed.exercises) ? parsed.exercises : [],
    };
  } catch {
    return null;
  }
}

export async function clearAuthSession(): Promise<void> {
  await Promise.all([
    clearSecureToken(),
    AsyncStorage.removeItem(SESSION_CACHE_KEY),
  ]);
}

export async function getPairedDeviceSerial(): Promise<string | null> {
  return AsyncStorage.getItem(PAIRED_SERIAL_KEY);
}

export async function setPairedDeviceSerial(serial: string | null): Promise<void> {
  if (!serial) {
    await AsyncStorage.removeItem(PAIRED_SERIAL_KEY);
  } else {
    await AsyncStorage.setItem(PAIRED_SERIAL_KEY, serial);
  }
}

export async function enqueueOfflineSession(
  payload: SessionUploadPayload
): Promise<number> {
  const current = await getOfflineSessions();
  const next = [...current, payload];
  await AsyncStorage.setItem(OFFLINE_SESSIONS_KEY, JSON.stringify(next));
  return next.length;
}

export async function getOfflineSessions(): Promise<SessionUploadPayload[]> {
  const raw = await AsyncStorage.getItem(OFFLINE_SESSIONS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as SessionUploadPayload[];
  } catch {
    return [];
  }
}

export async function clearOfflineSessions(): Promise<void> {
  await AsyncStorage.removeItem(OFFLINE_SESSIONS_KEY);
}

export async function enqueueExerciseCompletion(exerciseId: string): Promise<void> {
  const raw = await AsyncStorage.getItem(OFFLINE_EXERCISES_KEY);
  const current: string[] = raw ? JSON.parse(raw) : [];
  current.push(exerciseId);
  await AsyncStorage.setItem(OFFLINE_EXERCISES_KEY, JSON.stringify(current));
}

export async function popOfflineExerciseCompletions(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(OFFLINE_EXERCISES_KEY);
  if (!raw) return [];
  await AsyncStorage.removeItem(OFFLINE_EXERCISES_KEY);
  try {
    return JSON.parse(raw) as string[];
  } catch {
    return [];
  }
}
