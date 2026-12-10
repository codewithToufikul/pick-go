"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { apiFetch } from "@/lib/api";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const uid = searchParams.get("uid") ?? "";
  const token = searchParams.get("token") ?? "";

  const [verifying, setVerifying] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strengthLabel =
    newPassword.length === 0
      ? ""
      : newPassword.length < 8
        ? "Too short"
        : /[A-Z]/.test(newPassword) && /\d/.test(newPassword)
          ? "Strong"
          : "Fair";

  useEffect(() => {
    let active = true;

    async function verify() {
      if (!uid || !token) {
        if (!active) return;
        setTokenValid(false);
        setTokenError("Invalid or incomplete password reset link.");
        setVerifying(false);
        return;
      }

      try {
        await apiFetch("/users/verify-reset-token/", {
          method: "POST",
          body: JSON.stringify({ uid, token }),
        });
        if (!active) return;
        setTokenValid(true);
      } catch (err) {
        if (!active) return;
        setTokenValid(false);
        setTokenError(
          err instanceof Error
            ? err.message
            : "This password reset link is invalid or has expired."
        );
      } finally {
        if (active) setVerifying(false);
      }
    }

    void verify();
    return () => {
      active = false;
    };
  }, [uid, token]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/users/reset-password/", {
        method: "POST",
        body: JSON.stringify({
          uid,
          token,
          new_password: newPassword,
          new_password2: confirmPassword,
        }),
      });
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reset password."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (verifying) {
    return (
      <p className="text-sm text-[#78716C] py-4">
        Verifying your reset link...
      </p>
    );
  }

  if (!tokenValid) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="p-4 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-start gap-2.5 text-sm"
        >
          <AlertCircle size={20} strokeWidth={2} className="shrink-0 mt-0.5" />
          <span>{tokenError}</span>
        </div>

        <Link
          href="/forgot-password"
          className="w-full inline-flex items-center justify-center h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
        >
          Request New Reset Link
        </Link>

        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#78716C] hover:text-[#1C1917]"
        >
          <ArrowLeft size={15} strokeWidth={2} />
          Back to Login
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="p-4 rounded-[14px] bg-[#16A34A]/10 text-[#16A34A] flex items-start gap-2.5 text-sm"
        >
          <CheckCircle2 size={20} strokeWidth={2} className="shrink-0 mt-0.5" />
          <span>
            Your password has been reset successfully. You can now sign in with
            your new password.
          </span>
        </div>

        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="p-3 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] text-xs font-medium"
        >
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="reset-new-password"
            className="block text-sm font-medium text-[#1C1917]"
          >
            New Password
          </label>
          {strengthLabel && (
            <span
              className={`text-xs font-semibold ${
                strengthLabel === "Strong"
                  ? "text-[#16A34A]"
                  : "text-[#EA580C]"
              }`}
            >
              {strengthLabel}
            </span>
          )}
        </div>
        <div className="relative">
          <input
            id="reset-new-password"
            name="new_password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            aria-describedby="reset-password-hint"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Enter new password"
            className="w-full h-12 pl-4 pr-12 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
          />
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] p-1"
          >
            {showPassword ? (
              <EyeOff size={20} strokeWidth={2} />
            ) : (
              <Eye size={20} strokeWidth={2} />
            )}
          </button>
        </div>
        <p id="reset-password-hint" className="text-xs text-[#78716C]">
          Use 8+ characters with a mix of uppercase letters and numbers.
        </p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="reset-confirm-password"
          className="block text-sm font-medium text-[#1C1917]"
        >
          Confirm New Password
        </label>
        <input
          id="reset-confirm-password"
          name="new_password2"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter new password"
          className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
        />
      </div>

      <motion.button
        type="submit"
        whileTap={{ scale: 0.97 }}
        disabled={isSubmitting}
        className="w-full h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
      >
        {isSubmitting ? "Resetting..." : "Reset Password"}
      </motion.button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Reset Password"
      subtitle="Create a new password for your Pick&Go account."
    >
      <Suspense fallback={<p className="text-sm text-[#78716C]">Loading...</p>}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
