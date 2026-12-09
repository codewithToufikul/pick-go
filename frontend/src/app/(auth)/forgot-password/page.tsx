"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

export default function ForgotPasswordPage() {
  const [contact, setContact] = useState("");
  const [sent, setSent] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!contact.trim()) return;
    setSent(true);
  }

  return (
    <AuthShell
      title="Forgot Password?"
      subtitle="Enter your email or phone number to receive a reset link."
    >
      {sent ? (
        <div className="space-y-4">
          <div className="p-4 rounded-[14px] bg-[#16A34A]/10 text-[#16A34A] flex items-start gap-2.5 text-sm">
            <CheckCircle2 size={20} strokeWidth={2} className="shrink-0 mt-0.5" />
            <span>
              If an account exists for <strong>{contact}</strong>, a password
              reset link has been sent.
            </span>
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
          <div className="space-y-1.5">
            <label
              htmlFor="forgot-contact"
              className="block text-sm font-medium text-[#1C1917]"
            >
              Email or Phone
            </label>
            <input
              id="forgot-contact"
              name="contact"
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="you@example.com or 01700000000"
              className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <motion.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            className="w-full h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
          >
            Send Reset Link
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
