"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { apiFetch } from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";

export default function ChangePasswordPage() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }

    const tokens = getStoredTokens();
    if (!tokens) {
      setError("Please login first to change your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/users/change-password/", {
        method: "POST",
        token: tokens.access,
        body: JSON.stringify({
          old_password: oldPassword,
          new_password: newPassword,
          new_password2: confirmNewPassword,
        }),
      });
      setSuccess(true);
      setOldPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update password."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Change Password"
      subtitle="Keep your Pick&Go account secure with a strong password."
    >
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

        {success && (
          <div
            role="status"
            className="p-3 rounded-[14px] bg-[#16A34A]/10 text-[#16A34A] text-xs font-medium flex items-center gap-2"
          >
            <CheckCircle2 size={16} strokeWidth={2} />
            Password updated successfully.
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="current-password"
            className="block text-sm font-medium text-[#1C1917]"
          >
            Current Password
          </label>
          <input
            id="current-password"
            name="old_password"
            type="password"
            autoComplete="current-password"
            required
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="new-password"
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
          <input
            id="new-password"
            name="new_password"
            type="password"
            autoComplete="new-password"
            aria-describedby="password-hint"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
          />
          <p id="password-hint" className="text-xs text-[#78716C]">
            Use 8+ characters with a mix of uppercase letters and numbers.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirm-new-password"
            className="block text-sm font-medium text-[#1C1917]"
          >
            Confirm New Password
          </label>
          <input
            id="confirm-new-password"
            name="new_password2"
            type="password"
            autoComplete="new-password"
            required
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
          />
        </div>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          disabled={isSubmitting}
          className="w-full h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
        >
          {isSubmitting ? "Saving..." : "Save New Password"}
        </motion.button>

        <Link
          href="/profile"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#78716C] hover:text-[#1C1917]"
        >
          <ArrowLeft size={15} strokeWidth={2} />
          Back to Profile
        </Link>
      </form>
    </AuthShell>
  );
}
