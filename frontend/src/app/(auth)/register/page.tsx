"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch } from "@/lib/api";
import { saveTokens } from "@/lib/auth";
import type { AuthResponse, UserRole } from "@/types/user";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<UserRole>("customer");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the terms and conditions.");
      return;
    }

    setIsSubmitting(true);
    try {
      const [firstName, ...rest] = name.trim().split(/\s+/);
      const usernameBase =
        email.split("@")[0]?.replace(/[^a-zA-Z0-9_]/g, "") ||
        phone.replace(/\D/g, "");

      const data = await apiFetch<AuthResponse>("/users/register/", {
        method: "POST",
        body: JSON.stringify({
          username: usernameBase || `user_${Date.now()}`,
          first_name: firstName || "",
          last_name: rest.join(" "),
          phone: phone.trim(),
          email: email.trim(),
          password,
          password2: confirmPassword,
          role,
        }),
      });

      saveTokens({ access: data.access, refresh: data.refresh });
      await refreshProfile();
      router.push(role === "shop_owner" ? "/dashboard" : "/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create account."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Create Account"
      subtitle="Join Pick&Go as a Customer or Shop Owner."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="p-3 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] text-xs font-medium"
          >
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label
            htmlFor="reg-name"
            className="block text-sm font-medium text-[#1C1917]"
          >
            Full Name
          </label>
          <input
            id="reg-name"
            name="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Toufikul Islam"
            className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="reg-phone"
              className="block text-sm font-medium text-[#1C1917]"
            >
              Phone
            </label>
            <input
              id="reg-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01700000000"
              className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="reg-email"
              className="block text-sm font-medium text-[#1C1917]"
            >
              Email
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="reg-password"
              className="block text-sm font-medium text-[#1C1917]"
            >
              Password
            </label>
            <input
              id="reg-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="reg-confirm"
              className="block text-sm font-medium text-[#1C1917]"
            >
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              name="password2"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </div>

        {/* Role Chips */}
        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium text-[#1C1917]">
            Account Type
          </legend>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { value: "customer", label: "Customer" },
                { value: "shop_owner", label: "Shop Owner" },
              ] as const
            ).map((opt) => {
              const selected = role === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRole(opt.value)}
                  className={`h-11 rounded-full text-sm font-semibold border transition-colors ${
                    selected
                      ? "bg-[#EA580C] text-white border-[#EA580C]"
                      : "bg-white text-[#1C1917] border-[#F1EDE8]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="flex items-center gap-2 text-xs text-[#78716C] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="w-4 h-4 accent-[#EA580C]"
          />
          I agree to the Pick&amp;Go Terms &amp; Privacy Policy.
        </label>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          disabled={isSubmitting}
          className="w-full h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
        >
          {isSubmitting ? "Creating Account..." : "Create Account"}
        </motion.button>

        <GoogleAuthButton
          role={role}
          onSuccess={() => router.push("/")}
          onError={(msg) => setError(msg)}
        />

        <p className="text-center text-xs text-[#78716C] pt-1">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#EA580C] hover:underline"
          >
            Login
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
