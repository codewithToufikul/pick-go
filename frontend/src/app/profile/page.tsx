"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  User as UserIcon,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { apiFetch, apiFormFetch, resolveUserAvatarUrl } from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";
import type { User } from "@/types/user";

function ProfileContent() {
  const router = useRouter();
  const { user, logout, refreshProfile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState(user?.first_name ?? "");
  const [lastName, setLastName] = useState(user?.last_name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [address, setAddress] = useState(user?.address ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  if (!user) return null;

  const avatarUrl = resolveUserAvatarUrl(user);
  const fullName =
    `${user.first_name} ${user.last_name}`.trim() || user.username;

  function startEditing() {
    if (!user) return;
    setFirstName(user.first_name);
    setLastName(user.last_name);
    setPhone(user.phone ?? "");
    setAddress(user.address);
    setErrorMessage("");
    setStatusMessage("");
    setIsEditing(true);
  }

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");
    setIsUploadingPhoto(true);

    try {
      const formData = new FormData();
      formData.append("photo", file);
      await apiFormFetch<User>("/users/me/", formData, tokens.access, "PATCH");
      await refreshProfile();
      setStatusMessage("Profile photo updated.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload photo."
      );
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");
    setIsSaving(true);

    try {
      await apiFetch<User>("/users/me/", {
        method: "PATCH",
        token: tokens.access,
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone: phone.trim() || null,
          address: address.trim(),
        }),
      });
      await refreshProfile();
      setIsEditing(false);
      setStatusMessage("Profile details updated.");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update profile."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
          My Profile
        </h1>
        {!isEditing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-[14px] bg-white border border-[#F1EDE8] hover:border-[#EA580C] text-sm font-semibold text-[#1C1917] transition-colors"
          >
            <Pencil size={16} strokeWidth={2} />
            Edit Profile
          </button>
        )}
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-[14px] bg-[#16A34A]/10 text-[#16A34A] text-sm font-medium flex items-center gap-2"
        >
          <CheckCircle2 size={18} strokeWidth={2} />
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="p-3.5 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] text-sm font-medium"
        >
          {errorMessage}
        </div>
      )}

      <section className="card-surface p-6 space-y-5">
        {/* Avatar + Photo Upload */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={fullName}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-[18px] object-cover border border-[#F1EDE8]"
                />
              ) : (
                <span className="w-20 h-20 rounded-[18px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center">
                  <UserIcon size={30} strokeWidth={2} />
                </span>
              )}

              <button
                type="button"
                aria-label="Upload profile photo"
                disabled={isUploadingPhoto}
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.12)] transition-colors"
              >
                <Camera size={15} strokeWidth={2} />
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            <div>
              <h2 className="text-xl font-semibold text-[#1C1917]">
                {fullName}
              </h2>
              <span className="inline-block mt-1 px-3 py-0.5 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold capitalize">
                {user.role.replace("_", " ")}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={isUploadingPhoto}
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-4 rounded-[14px] bg-[#FFFBF5] border border-[#F1EDE8] hover:border-[#EA580C] text-xs font-semibold text-[#1C1917] transition-colors"
          >
            {isUploadingPhoto ? "Uploading..." : "Change Photo"}
          </button>
        </div>

        {/* Profile Details or Edit Form */}
        {isEditing ? (
          <form
            onSubmit={handleSaveProfile}
            className="border-t border-[#F1EDE8] pt-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-first-name"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  First Name
                </label>
                <input
                  id="profile-first-name"
                  name="first_name"
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-last-name"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  Last Name
                </label>
                <input
                  id="profile-last-name"
                  name="last_name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-phone"
                className="block text-sm font-medium text-[#1C1917]"
              >
                Phone Number
              </label>
              <input
                id="profile-phone"
                name="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01700000000"
                className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-address"
                className="block text-sm font-medium text-[#1C1917]"
              >
                Delivery Address
              </label>
              <input
                id="profile-address"
                name="address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House 14, Road 6, Mohammadpur, Dhaka"
                className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
              />
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={isSaving}
                className="h-11 px-5 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {isSaving ? "Saving..." : "Save Changes"}
              </motion.button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="h-11 px-5 rounded-[14px] bg-white border border-[#F1EDE8] text-sm font-semibold text-[#78716C] hover:text-[#1C1917]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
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
        )}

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
