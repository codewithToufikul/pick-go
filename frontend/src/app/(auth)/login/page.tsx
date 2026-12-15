"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import { useAuth } from "@/hooks/useAuth";
import { userHasRole } from "@/types/user";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const loggedIn = await login(identifier.trim(), password);
      const nextUrl =
        searchParams.get("next") ||
        (userHasRole(loggedIn, "shop_owner") ? "/dashboard" : "/");
      router.push(nextUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid username or password."
      );
    } finally {
      setIsSubmitting(false);
    }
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
        <label
          htmlFor="login-identifier"
          className="block text-sm font-medium text-[#1C1917]"
        >
          Username / Email / Phone
        </label>
        <input
          id="login-identifier"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="Enter your username"
          className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="login-password"
          className="block text-sm font-medium text-[#1C1917]"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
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
      </div>

      <div className="flex items-center justify-between text-xs">
        <label className="inline-flex items-center gap-2 text-[#78716C] cursor-pointer">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="w-4 h-4 accent-[#EA580C]"
          />
          Remember me
        </label>
        <Link
          href="/forgot-password"
          className="font-semibold text-[#EA580C] hover:underline"
        >
          Forgot Password?
        </Link>
      </div>

      <motion.button
        type="submit"
        whileTap={{ scale: 0.97 }}
        disabled={isSubmitting}
        className="w-full h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
      >
        {isSubmitting ? "Signing in..." : "Login"}
      </motion.button>

      <GoogleAuthButton
        onSuccess={() => {
          const nextUrl = searchParams.get("next") || "/";
          router.push(nextUrl);
        }}
        onError={(msg) => setError(msg)}
      />

      <p className="text-center text-xs text-[#78716C] pt-1">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-semibold text-[#EA580C] hover:underline"
        >
          Register
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome Back"
      subtitle="Sign in to continue ordering or tracking your delivery."
    >
      <Suspense fallback={<p className="text-sm text-[#78716C]">Loading...</p>}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
