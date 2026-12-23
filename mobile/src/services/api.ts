import type {
  ActivePrescription,
  ExerciseAssignment,
  MobileAccountInfo,
  MobileAuthSession,
  SessionUploadPayload,
} from "../types/models";
import {
  clearOfflineSessions,
  enqueueExerciseCompletion,
  enqueueOfflineSession,
  getApiBaseUrl,
  getOfflineSessions,
  getSecureToken,
  popOfflineExerciseCompletions,
} from "./storage";

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  authenticated = false
): Promise<T> {
  const baseUrl = await getApiBaseUrl();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (authenticated) {
    const token = await getSecureToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Server error (${res.status})`);
  }
  return data as T;
}

export async function mobileLogin(
  username: string,
  password: string
): Promise<MobileAuthSession> {
  const cleanUsername = username.trim();
  const res = await apiRequest<Partial<MobileAuthSession> & { patient: MobileAuthSession["patient"]; token: string }>("/api/mobile/login", {
    method: "POST",
    body: JSON.stringify({ username: cleanUsername, password }),
  });

  return {
    token: res.token,
    mustChangePassword: Boolean(res.mustChangePassword),
    account: res.account ?? {
      username: cleanUsername,
      email: null,
      maskedEmail: null,
    },
    patient: res.patient,
    activePrescription: res.activePrescription ?? null,
    exercises: Array.isArray(res.exercises) ? res.exercises : [],
  };
}

export async function mobileLogout(): Promise<void> {
  try {
    await apiRequest("/api/mobile/logout", { method: "POST" }, true);
  } catch {
    // Still allow local sign-out if the phone is temporarily offline
  }
}

export async function updateMobileAccount(params: {
  currentPassword: string;
  newUsername?: string;
  newEmail?: string;
  newPassword?: string;
}): Promise<{
  ok: boolean;
  token: string;
  mustChangePassword: boolean;
  account: MobileAccountInfo;
  message: string;
}> {
  try {
    return await apiRequest(
      "/api/mobile/account",
      {
        method: "POST",
        body: JSON.stringify(params),
      },
      true
    );
  } catch (err) {
    // Fallback if Vercel has not yet received the latest /api/mobile/account deployment
    if (
      err instanceof Error &&
      err.message.includes("404") &&
      params.newPassword
    ) {
      const existingToken = (await getSecureToken()) || "";
      await apiRequest(
        "/api/mobile/password",
        {
          method: "POST",
          body: JSON.stringify({
            currentPassword: params.currentPassword,
            newPassword: params.newPassword,
          }),
        },
        true
      );
      return {
        ok: true,
        token: existingToken,
        mustChangePassword: false,
        account: {
          username: params.newUsername || "patient",
          email: params.newEmail || null,
          maskedEmail: params.newEmail || null,
        },
        message: "Password updated successfully.",
      };
    }
    throw err;
  }
}

export async function lookupPatientRecoveryEmail(username: string): Promise<{
  hasEmail: boolean;
  maskedEmail: string;
}> {
  return apiRequest("/api/mobile/forgot-password/lookup", {
    method: "POST",
    body: JSON.stringify({ username: username.trim() }),
  });
}

export async function sendPatientRecoveryCode(username: string): Promise<{
  ok: boolean;
  maskedEmail: string;
  message: string;
}> {
  return apiRequest("/api/mobile/forgot-password", {
    method: "POST",
    body: JSON.stringify({ username: username.trim() }),
  });
}

export async function verifyPatientRecoveryCode(
  username: string,
  code: string
): Promise<{ verified: boolean; username: string }> {
  return apiRequest("/api/mobile/forgot-password/verify", {
    method: "POST",
    body: JSON.stringify({
      username: username.trim(),
      code: code.trim(),
    }),
  });
}

export async function resetPatientPassword(
  username: string,
  code: string,
  newPassword: string
): Promise<{ ok: boolean; username: string; message: string }> {
  return apiRequest("/api/mobile/recover", {
    method: "POST",
    body: JSON.stringify({
      username: username.trim(),
      code: code.trim(),
      newPassword,
    }),
  });
}

export async function fetchCloudSync(): Promise<{
  syncedAt: string;
  deviceBinding: {
    deviceSerial: string;
    bleMacAddress: string | null;
    affectedLeg: "LEFT" | "RIGHT" | "BILATERAL";
  };
  activePrescription: ActivePrescription | null;
  exercises: ExerciseAssignment[];
}> {
  return apiRequest("/api/mobile/sync", { method: "GET" }, true);
}

export async function reportExerciseCompleted(exerciseId: string): Promise<boolean> {
  try {
    await apiRequest(
      "/api/mobile/sync",
      {
        method: "POST",
        body: JSON.stringify({ exerciseId }),
      },
      true
    );
    return true;
  } catch {
    await enqueueExerciseCompletion(exerciseId);
    return false;
  }
}

export async function uploadOrQueueSession(
  sessionPayload: SessionUploadPayload
): Promise<{ uploaded: boolean; queuedCount: number }> {
  try {
    const pending = await getOfflineSessions();
    const batch = [...pending, sessionPayload];
    await apiRequest(
      "/api/mobile/sessions",
      {
        method: "POST",
        body: JSON.stringify({ sessions: batch }),
      },
      true
    );
    await clearOfflineSessions();
    return { uploaded: true, queuedCount: 0 };
  } catch {
    const count = await enqueueOfflineSession(sessionPayload);
    return { uploaded: false, queuedCount: count };
  }
}

export async function flushOfflineQueue(): Promise<{
  flushedSessions: number;
  flushedExercises: number;
}> {
  let flushedSessions = 0;
  let flushedExercises = 0;

  const pendingSessions = await getOfflineSessions();
  if (pendingSessions.length > 0) {
    await apiRequest(
      "/api/mobile/sessions",
      {
        method: "POST",
        body: JSON.stringify({ sessions: pendingSessions }),
      },
      true
    );
    await clearOfflineSessions();
    flushedSessions = pendingSessions.length;
  }

  const pendingEx = await popOfflineExerciseCompletions();
  for (const exId of pendingEx) {
    try {
      await apiRequest(
        "/api/mobile/sync",
        {
          method: "POST",
          body: JSON.stringify({ exerciseId: exId }),
        },
        true
      );
      flushedExercises += 1;
    } catch {
      await enqueueExerciseCompletion(exId);
    }
  }

  return { flushedSessions, flushedExercises };
}
