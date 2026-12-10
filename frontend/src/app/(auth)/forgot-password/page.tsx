"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { apiFetch } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const data = await apiFetch<{ detail: string }>("/users/forgot-password/", {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      });
      setMessage(
        data.detail ||
          "If an account exists with this email, a password reset link has been sent."
      );
      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to send password reset link."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Forgot Password?"
      subtitle="Enter your registered email address to receive a reset link."
    >
      {sent ? (
        <div className="space-y-4">
          <div
            role="status"
            className="p-4 rounded-[14px] bg-[#16A34A]/10 text-[#16A34A] flex items-start gap-2.5 text-sm"
          >
            <CheckCircle2
              size={20}
              strokeWidth={2}
              className="shrink-0 mt-0.5"
            />
            <span>{message}</span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#EA580C] hover:underline"
          >
            <ArrowLeft size={16} strokeWidth={2} />
            Back to Login
          </Link>
        </div>
      ) : (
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
            <label
              htmlFor="forgot-email"
              className="block text-sm font-medium text-[#1C1917]"
            >
              Email Address
            </label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            disabled={isSubmitting}
            className="w-full h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {isSubmitting ? "Sending..." : "Send Reset Link"}
          </motion.button>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#78716C] hover:text-[#1C1917]"
          >
            <ArrowLeft size={15} strokeWidth={2} />
            Back to Login
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
