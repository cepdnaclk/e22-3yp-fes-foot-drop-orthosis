"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  UserCog,
  X,
} from "lucide-react";

type PortalTab = "DOCTOR" | "OPERATOR";
type RecoveryPopupStep =
  | "LOOKUP"
  | "CONFIRM_MASKED"
  | "ENTER_CODE"
  | "SET_NEW_PASSWORD"
  | "KEY_TOKEN";

export default function LoginPage() {
  const [activeTab, setActiveTab] = useState<PortalTab>("DOCTOR");

  // Login fields
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Recovery Popup Modal state
  const [popupOpen, setPopupOpen] = useState(false);
  const [popupStep, setPopupStep] = useState<RecoveryPopupStep>("LOOKUP");
  const [popupLoading, setPopupLoading] = useState(false);
  const [popupError, setPopupError] = useState<string | null>(null);

  const [recUsername, setRecUsername] = useState("");
  const [recEmailParam, setRecEmailParam] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [recCode, setRecCode] = useState("");

  // Backup Key/Token fields
  const [recLicense, setRecLicense] = useState("");
  const [recSecret, setRecSecret] = useState("");

  // New password fields
  const [recNewPassword, setRecNewPassword] = useState("");
  const [recConfirmPassword, setRecConfirmPassword] = useState("");

  const verifyEmailCode = useCallback(
    async (opts: {
      targetUsername?: string;
      targetEmail?: string;
      codeValue: string;
      roleValue: PortalTab;
    }) => {
      setPopupError(null);
      setPopupLoading(true);
      try {
        const res = await fetch("/api/auth/forgot-password/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: opts.targetUsername || undefined,
            email: opts.targetEmail || undefined,
            role: opts.roleValue,
            code: opts.codeValue.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setPopupError(data.error || "Invalid or expired verification code.");
          return;
        }
        if (data.username) setRecUsername(data.username);
        setPopupStep("SET_NEW_PASSWORD");
      } catch {
        setPopupError("Unable to verify code with StrideX server.");
      } finally {
        setPopupLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const resolvedTab: PortalTab =
      tabParam === "operator" ? "OPERATOR" : "DOCTOR";
    if (tabParam === "operator" || tabParam === "doctor") {
      setActiveTab(resolvedTab);
    }

    if (params.get("mode") === "reset") {
      const emailParam = params.get("email") || "";
      const codeParam = params.get("code") || "";
      setRecEmailParam(emailParam);
      setRecCode(codeParam);
      setPopupStep("ENTER_CODE");
      setPopupOpen(true);
      if (emailParam && codeParam) {
        verifyEmailCode({
          targetEmail: emailParam,
          codeValue: codeParam,
          roleValue: resolvedTab,
        });
      }
    }
  }, [verifyEmailCode]);

  function switchTab(tab: PortalTab) {
    setActiveTab(tab);
    setUsername("");
    setPassword("");
    setError(null);
    setNotice(null);
  }

  async function lookupAccountEmail(targetUsername: string) {
    setPopupError(null);
    setPopupLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: targetUsername.trim(),
          role: activeTab,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPopupError(data.error || "Unable to locate account recovery email.");
        return;
      }
      setMaskedEmail(data.maskedEmail);
      setPopupStep("CONFIRM_MASKED");
    } catch {
      setPopupError("Unable to reach StrideX recovery service.");
    } finally {
      setPopupLoading(false);
    }
  }

  async function handleOpenForgotPopup() {
    setPopupError(null);
    setRecCode("");
    setRecNewPassword("");
    setRecConfirmPassword("");
    setRecEmailParam("");
    setMaskedEmail("");

    const prefilled = username.trim().toLowerCase();
    setRecUsername(prefilled);
    setPopupOpen(true);

    if (prefilled) {
      setPopupStep("LOOKUP");
      await lookupAccountEmail(prefilled);
    } else {
      setPopupStep("LOOKUP");
    }
  }

  async function handleSendConfirmedEmail() {
    setPopupError(null);
    setPopupLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: recUsername.trim(),
          role: activeTab,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPopupError(data.error || "Failed to send recovery email.");
        return;
      }
      if (data.maskedEmail) setMaskedEmail(data.maskedEmail);
      setPopupStep("ENTER_CODE");
    } catch {
      setPopupError("Unable to reach StrideX email service.");
    } finally {
      setPopupLoading(false);
    }
  }

  async function handleVerifyCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    await verifyEmailCode({
      targetUsername: recUsername.trim(),
      targetEmail: recEmailParam.trim(),
      codeValue: recCode,
      roleValue: activeTab,
    });
  }

  async function handleSetNewPasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPopupError(null);
    if (recNewPassword !== recConfirmPassword) {
      setPopupError("New password and confirmation do not match.");
      return;
    }

    setPopupLoading(true);
    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: "EMAIL",
          role: activeTab,
          username: recUsername.trim() || undefined,
          email: recEmailParam.trim() || undefined,
          code: recCode,
          newPassword: recNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPopupError(data.error || "Password update failed.");
        return;
      }

      setNotice(data.message);
      if (data.username) setUsername(data.username);
      setPassword("");
      setPopupOpen(false);
    } catch {
      setPopupError("Unable to reach StrideX recovery service.");
    } finally {
      setPopupLoading(false);
    }
  }

  async function handleKeyRecoverSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPopupError(null);
    if (recNewPassword !== recConfirmPassword) {
      setPopupError("New password and confirmation do not match.");
      return;
    }

    setPopupLoading(true);
    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: "KEY",
          identifier: recUsername.trim(),
          role: activeTab,
          licenseNumber: activeTab === "DOCTOR" ? recLicense : undefined,
          recoverySecret: recSecret,
          newPassword: recNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPopupError(data.error || "Recovery failed.");
        return;
      }

      setNotice(data.message);
      if (data.username) setUsername(data.username);
      setPassword("");
      setPopupOpen(false);
    } catch {
      setPopupError("Unable to reach StrideX recovery service.");
    } finally {
      setPopupLoading(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          username: username.trim(),
          password,
          expectedRole: activeTab,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }

      if (data.user?.role === "DOCTOR") {
        window.location.assign("/doctor");
        return;
      }
      if (data.user?.role === "OPERATOR") {
        window.location.assign("/operator");
        return;
      }

      setError("Unsupported portal role.");
      setLoading(false);
    } catch {
      setError("Unable to reach StrideX authentication service.");
      setLoading(false);
    }
  }

  const isDoctor = activeTab === "DOCTOR";

  // Strong password policy indicators for Step 4
  const hasLen = recNewPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(recNewPassword);
  const hasLower = /[a-z]/.test(recNewPassword);
  const hasNum = /[0-9]/.test(recNewPassword);
  const hasSpec = /[^A-Za-z0-9]/.test(recNewPassword);

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#eef2f6] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        {/* Official Brand Header */}
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <Activity className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-800">
            StrideX Clinical Portal
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Authorized Clinician &amp; Clinic Operator Access
          </p>
        </div>

        {/* Official Centered Sign-In Card with Separate Doctor & Operator Tabs */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-[#fcfdfe] shadow-sm">
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-100/80">
            <button
              type="button"
              onClick={() => switchTab("DOCTOR")}
              className={`flex items-center justify-center gap-2 border-b-2 px-4 py-3.5 text-sm font-semibold transition ${
                isDoctor
                  ? "border-teal-700 bg-[#fcfdfe] text-teal-800"
                  : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              }`}
            >
              <Stethoscope className="h-4 w-4" />
              <span>Doctors</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab("OPERATOR")}
              className={`flex items-center justify-center gap-2 border-b-2 px-4 py-3.5 text-sm font-semibold transition ${
                !isDoctor
                  ? "border-slate-700 bg-[#fcfdfe] text-slate-800"
                  : "border-transparent text-slate-500 hover:bg-slate-50 hover:text-slate-700"
              }`}
            >
              <UserCog className="h-4 w-4" />
              <span>Operator</span>
            </button>
          </div>

          <div className="p-6 sm:p-8">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-800">
                {isDoctor ? "Clinician Sign In" : "Operator Sign In"}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                  isDoctor
                    ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                    : "bg-slate-100 text-slate-700 ring-1 ring-slate-300"
                }`}
              >
                {activeTab}
              </span>
            </div>

            {notice && (
              <div className="mb-5 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div className="mb-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={
                    isDoctor ? "Enter doctor username" : "Enter operator username"
                  }
                  required
                  autoComplete="username"
                  className={`w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                    isDoctor
                      ? "focus:border-teal-600 focus:ring-teal-500/20"
                      : "focus:border-slate-700 focus:ring-slate-500/20"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    required
                    autoComplete="current-password"
                    className={`w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 outline-none transition focus:ring-2 ${
                      isDoctor
                        ? "focus:border-teal-600 focus:ring-teal-500/20"
                        : "focus:border-slate-700 focus:ring-slate-500/20"
                    }`}
                  />
                  <Lock className="absolute top-3 right-3 h-4 w-4 text-slate-400" />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-60 ${
                  isDoctor
                    ? "bg-teal-700 hover:bg-teal-800"
                    : "bg-slate-800 hover:bg-slate-900"
                }`}
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={handleOpenForgotPopup}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Forgot password?</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Official Footer Notice */}
        <div className="mt-5 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
          <span>
            TLS, AES-256-GCM &amp; RBAC enforced. Patients use the StrideX Mobile App.
          </span>
        </div>
      </div>

      {/* Password Recovery Confirmation & Two-Step Verification Popup */}
      {popupOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg text-white ${
                    isDoctor ? "bg-teal-700" : "bg-slate-800"
                  }`}
                >
                  {popupStep === "SET_NEW_PASSWORD" ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {popupStep === "SET_NEW_PASSWORD"
                      ? "Set New Password"
                      : isDoctor
                        ? "Doctor Password Recovery"
                        : "Operator Password Recovery"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {popupStep === "SET_NEW_PASSWORD"
                      ? "Code verified — create your new password"
                      : "Verified email recovery"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPopupOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {popupError && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{popupError}</span>
              </div>
            )}

            {/* Step 1: Enter Username to look up masked email */}
            {popupStep === "LOOKUP" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupAccountEmail(recUsername);
                }}
                className="space-y-4"
              >
                <p className="text-xs leading-relaxed text-slate-600">
                  Enter your {isDoctor ? "Doctor" : "Operator"} username to look up your
                  registered recovery email address.
                </p>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={recUsername}
                    onChange={(e) => setRecUsername(e.target.value.toLowerCase())}
                    placeholder={isDoctor ? "e.g., dr.anil" : "e.g., operator1"}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    autoFocus
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPopupOpen(false)}
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={popupLoading}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                      isDoctor
                        ? "bg-teal-700 hover:bg-teal-800"
                        : "bg-slate-800 hover:bg-slate-900"
                    }`}
                  >
                    {popupLoading ? "Looking up..." : "Find Recovery Email"}
                  </button>
                </div>
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPopupError(null);
                      setPopupStep("KEY_TOKEN");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Use Recovery Key / Operator Token instead</span>
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: Masked Email Confirmation Popup */}
            {popupStep === "CONFIRM_MASKED" && (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-slate-600">
                  Do you want to send a password recovery verification code and reset link
                  to the email registered for{" "}
                  <strong className="font-mono text-slate-900">{recUsername}</strong>?
                </p>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center">
                  <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Registered Recovery Email
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {maskedEmail}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPopupOpen(false)}
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={popupLoading}
                    onClick={handleSendConfirmedEmail}
                    className={`flex-1 rounded-lg px-3 py-2.5 text-xs font-semibold text-white shadow-sm disabled:opacity-60 ${
                      isDoctor
                        ? "bg-teal-700 hover:bg-teal-800"
                        : "bg-slate-800 hover:bg-slate-900"
                    }`}
                  >
                    {popupLoading ? "Sending..." : "Yes, Send Recovery Email"}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setPopupError(null);
                      setPopupStep("LOOKUP");
                    }}
                    className="font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Change username
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPopupError(null);
                      setPopupStep("KEY_TOKEN");
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900"
                  >
                    <KeyRound className="h-3 w-3" />
                    <span>Use Recovery Key / Token</span>
                  </button>
                </div>
              </div>
            )}

            {/* Step 3: Ask ONLY for the 6-Digit Verification Code first */}
            {popupStep === "ENTER_CODE" && (
              <form onSubmit={handleVerifyCodeSubmit} className="space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
                  Verification code sent to{" "}
                  <strong className="font-mono">
                    {maskedEmail || recEmailParam || "your registered email"}
                  </strong>
                  . Enter the 6-digit code from your email to continue.
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    6-Digit Verification Code *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={recCode}
                    onChange={(e) => setRecCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="000000"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center font-mono text-lg font-bold tracking-[0.4em] outline-none focus:border-teal-600"
                    autoFocus
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPopupOpen(false)}
                    className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={popupLoading || recCode.length < 6}
                    className={`flex-1 rounded-lg px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60 ${
                      isDoctor
                        ? "bg-teal-700 hover:bg-teal-800"
                        : "bg-slate-800 hover:bg-slate-900"
                    }`}
                  >
                    {popupLoading ? "Verifying Code..." : "Verify Code"}
                  </button>
                </div>

                <div className="text-center text-[11px]">
                  <button
                    type="button"
                    disabled={popupLoading}
                    onClick={handleSendConfirmedEmail}
                    className="font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Resend verification code
                  </button>
                </div>
              </form>
            )}

            {/* Step 4: Appears ONLY after the 6-digit code is verified */}
            {popupStep === "SET_NEW_PASSWORD" && (
              <form onSubmit={handleSetNewPasswordSubmit} className="space-y-4">
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Code verified for{" "}
                    <span className="font-mono">{recUsername || recEmailParam}</span>.
                    Enter your new password below.
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    New Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={recNewPassword}
                    onChange={(e) => setRecNewPassword(e.target.value)}
                    placeholder="Enter new strong password"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={recConfirmPassword}
                    onChange={(e) => setRecConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-50 p-3 text-[11px] sm:grid-cols-3">
                  <span className={hasLen ? "font-semibold text-emerald-700" : "text-slate-400"}>
                    • 8+ chars
                  </span>
                  <span className={hasUpper ? "font-semibold text-emerald-700" : "text-slate-400"}>
                    • Uppercase
                  </span>
                  <span className={hasLower ? "font-semibold text-emerald-700" : "text-slate-400"}>
                    • Lowercase
                  </span>
                  <span className={hasNum ? "font-semibold text-emerald-700" : "text-slate-400"}>
                    • Number
                  </span>
                  <span className={hasSpec ? "font-semibold text-emerald-700" : "text-slate-400"}>
                    • Symbol
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={popupLoading}
                  className={`w-full rounded-lg px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-60 ${
                    isDoctor
                      ? "bg-teal-700 hover:bg-teal-800"
                      : "bg-slate-800 hover:bg-slate-900"
                  }`}
                >
                  {popupLoading ? "Updating Password..." : "Save New Password"}
                </button>
              </form>
            )}

            {/* Alternative Step: Recovery Key / Operator Reset Token */}
            {popupStep === "KEY_TOKEN" && (
              <form onSubmit={handleKeyRecoverSubmit} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Username or Email *
                  </label>
                  <input
                    type="text"
                    required
                    value={recUsername}
                    onChange={(e) => setRecUsername(e.target.value.toLowerCase())}
                    placeholder={isDoctor ? "dr.anil" : "operator1"}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                  />
                </div>

                {isDoctor && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Medical License Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={recLicense}
                      onChange={(e) => setRecLicense(e.target.value.toUpperCase())}
                      placeholder="e.g., MED-NR-44102"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-teal-600"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Recovery Key or Operator Reset Token *
                  </label>
                  <input
                    type="text"
                    required
                    value={recSecret}
                    onChange={(e) => setRecSecret(e.target.value.toUpperCase())}
                    placeholder="REC-... or RST-..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-teal-600"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      New Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={recNewPassword}
                      onChange={(e) => setRecNewPassword(e.target.value)}
                      placeholder="Strong password"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={recConfirmPassword}
                      onChange={(e) => setRecConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-600"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPopupError(null);
                      setPopupStep("LOOKUP");
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Back to Email
                  </button>
                  <button
                    type="submit"
                    disabled={popupLoading}
                    className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                      isDoctor
                        ? "bg-teal-700 hover:bg-teal-800"
                        : "bg-slate-800 hover:bg-slate-900"
                    }`}
                  >
                    {popupLoading ? "Resetting..." : "Reset Password"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
