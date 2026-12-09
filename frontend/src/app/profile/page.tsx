"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, LogOut, Mail, MapPin, Phone, User as UserIcon } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";

function ProfileContent() {
  const router = useRouter();
  const { user, logout } = useAuth();

  if (!user) return null;

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
        My Profile
      </h1>

      <section className="card-surface p-6 space-y-5">
        <div className="flex items-center gap-4">
          <span className="w-16 h-16 rounded-[18px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center shrink-0">
            <UserIcon size={28} strokeWidth={2} />
          </span>
          <div>
            <h2 className="text-xl font-semibold text-[#1C1917]">
              {user.first_name || user.last_name
                ? `${user.first_name} ${user.last_name}`.trim()
                : user.username}
            </h2>
            <span className="inline-block mt-1 px-3 py-0.5 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold capitalize">
              {user.role.replace("_", " ")}
            </span>
          </div>
        </div>

        <div className="border-t border-[#F1EDE8] pt-4 space-y-3 text-sm">
          <div className="flex items-center gap-3 text-[#1C1917]">
            <Mail size={18} strokeWidth={2} className="text-[#78716C]" />
            <span>{user.email || "No email set"}</span>
          </div>
          <div className="flex items-center gap-3 text-[#1C1917]">
            <Phone size={18} strokeWidth={2} className="text-[#78716C]" />
            <span>{user.phone || "No phone set"}</span>
          </div>
          <div className="flex items-center gap-3 text-[#1C1917]">
            <MapPin size={18} strokeWidth={2} className="text-[#78716C]" />
            <span>{user.address || "Mohammadpur, Dhaka"}</span>
          </div>
        </div>

        <div className="border-t border-[#F1EDE8] pt-4 flex flex-wrap gap-3">
          <Link
            href="/change-password"
            className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-white border border-[#F1EDE8] hover:border-[#EA580C] text-sm font-semibold text-[#1C1917]"
          >
            <KeyRound size={17} strokeWidth={2} />
            Change Password
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            <LogOut size={17} strokeWidth={2} />
            Logout
          </button>
        </div>
      </section>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AppShell>
      <RequireAuth>
        <ProfileContent />
      </RequireAuth>
    </AppShell>
  );
}
