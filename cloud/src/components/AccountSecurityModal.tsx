"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";

interface AccountSecurityModalProps {
  open: boolean;
  forced?: boolean;
  currentUsername: string;
  currentEmail?: string | null;
  onClose: () => void;
}

export function AccountSecurityModal({
  open,
  forced = false,
  currentUsername,
  currentEmail,
  onClose,
}: AccountSecurityModalProps) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState(currentUsername);
  const [newEmail, setNewEmail] = useState(currentEmail || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rotateRecoveryKey, setRotateRecoveryKey] = useState(forced);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  if (!open) return null;

  const hasLen = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasNum = /[0-9]/.test(newPassword);
  const hasSpec = /[^A-Za-z0-9]/.test(newPassword);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (newPassword && newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    if (forced && !newPassword) {
      setError("Please enter a new personal password to replace your default password.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newUsername:
            newUsername.trim() !== currentUsername ? newUsername.trim() : undefined,
          newEmail:
            newEmail.trim() && newEmail.trim() !== (currentEmail || "")
              ? newEmail.trim()
              : undefined,
          newPassword: newPassword || undefined,
          rotateRecoveryKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update security settings.");
        return;
      }

      setSuccessMsg(data.message || "Credentials updated.");
      if (data.recoveryKey) {
        setGeneratedKey(data.recoveryKey);
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      router.refresh();
    } catch {
      setError("Network error while updating account settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {forced
                  ? "Default Password Update Required"
                  : "Account & Security Settings"}
              </h2>
              <p className="text-xs text-slate-500">
                {forced
                  ? "Please replace your initial password before continuing."
                  : "Update your username, recovery email, password, or Recovery Key"}
              </p>
            </div>
          </div>
          {!forced && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span>{successMsg}</span>
            </div>
            {generatedKey && (
              <div className="mt-3 rounded-lg border border-emerald-300 bg-white p-3">
                <div className="text-[11px] font-bold text-slate-700">
                  Save Your Personal Recovery Key (Shown Once):
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <code className="font-mono text-sm font-bold text-teal-800">
                    {generatedKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(generatedKey);
                      setCopiedKey(true);
                      setTimeout(() => setCopiedKey(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                  >
                    <Copy className="h-3 w-3" />
                    <span>{copiedKey ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            )}
            {forced && (
              <button
                type="button"
                onClick={onClose}
                className="mt-3 w-full rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Continue to Workspace
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Current Password *
            </label>
            <div className="relative">
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter your current password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 pr-9 text-sm outline-none focus:border-teal-600"
              />
              <Lock className="absolute top-2.5 right-3 h-4 w-4 text-slate-400" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Username
              </label>
              <input
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value.toLowerCase())}
                placeholder="4-32 chars (a-z, 0-9, ., _, -)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Recovery Email
              </label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value.toLowerCase())}
                placeholder="doctor@clinic.org"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                New Password {forced ? "*" : "(Optional)"}
              </label>
              <input
                type="password"
                required={forced}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Strong password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Confirm New Password
              </label>
              <input
                type="password"
                required={Boolean(newPassword)}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
              />
            </div>
          </div>

          {newPassword && (
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-50 p-3 text-[11px] sm:grid-cols-3">
              <span className={hasLen ? "font-semibold text-emerald-700" : "text-slate-400"}>
                • 8+ characters
              </span>
              <span className={hasUpper ? "font-semibold text-emerald-700" : "text-slate-400"}>
                • Uppercase (A-Z)
              </span>
              <span className={hasLower ? "font-semibold text-emerald-700" : "text-slate-400"}>
                • Lowercase (a-z)
              </span>
              <span className={hasNum ? "font-semibold text-emerald-700" : "text-slate-400"}>
                • Number (0-9)
              </span>
              <span className={hasSpec ? "font-semibold text-emerald-700" : "text-slate-400"}>
                • Special (!@#$)
              </span>
            </div>
          )}

          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={rotateRecoveryKey}
              onChange={(e) => setRotateRecoveryKey(e.target.checked)}
              className="h-4 w-4 rounded accent-teal-600"
            />
            <span className="flex items-center gap-1.5 font-medium">
              <RefreshCw className="h-3.5 w-3.5 text-teal-600" />
              Generate a new backup Personal Recovery Key
            </span>
          </label>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{saving ? "Encrypting & Updating..." : "Save Security Settings"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
