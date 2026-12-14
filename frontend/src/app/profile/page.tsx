"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ReceiptText,
  ShoppingBag,
  Store as StoreIcon,
  User as UserIcon,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { EmptyOrdersIllustration } from "@/components/illustrations/FlatIllustrations";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import {
  apiFetch,
  apiFormFetch,
  fetchOrders,
  resolveUserAvatarUrl,
  type BackendOrder,
} from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";
import { getUserRoleLabel, userHasRole, type User } from "@/types/user";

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

  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [historyFilter, setHistoryFilter] = useState<
    "all" | "active" | "completed"
  >("all");

  const isShopOwner = userHasRole(user, "shop_owner");

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    if (!user || !tokens || isShopOwner) {
      Promise.resolve().then(() => {
        if (active) setOrdersLoading(false);
      });
      return () => {
        active = false;
      };
    }

    fetchOrders(tokens.access)
      .then((data) => {
        if (active) setOrders(data);
      })
      .catch(() => {
        if (active) setOrders([]);
      })
      .finally(() => {
        if (active) setOrdersLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, isShopOwner]);

  const orderStats = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => !["delivered", "picked_up", "cancelled"].includes(o.status)
    );
    const totalSpent = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    return {
      totalCount: orders.length,
      activeCount: activeOrders.length,
      latestActive: activeOrders[0] ?? null,
      totalSpent: Math.round(totalSpent),
    };
  }, [orders]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === "all") return orders;
    if (historyFilter === "active") {
      return orders.filter(
        (o) => !["delivered", "picked_up", "cancelled"].includes(o.status)
      );
    }
    return orders.filter(
      (o) => o.status === "delivered" || o.status === "picked_up"
    );
  }, [orders, historyFilter]);

  if (!user) return null;

  const avatarUrl = resolveUserAvatarUrl(user);
  const fullName =
    `${user.first_name} ${user.last_name}`.trim() || user.username;
  const memberSince = user.date_joined
    ? new Date(user.date_joined).toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      })
    : "Recently joined";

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
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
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

      {/* Profile Card */}
      <section className="card-surface p-6 space-y-5">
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
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="inline-block px-3 py-0.5 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold capitalize">
                  {getUserRoleLabel(user)}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-[#78716C]">
                  <Calendar size={13} strokeWidth={2} />
                  Member since {memberSince}
                </span>
              </div>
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
                Saved Delivery Address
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
          <div className="border-t border-[#F1EDE8] pt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-center gap-2.5 text-[#1C1917]">
              <Mail size={18} strokeWidth={2} className="text-[#78716C] shrink-0" />
              <span className="truncate">{user.email || "No email set"}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#1C1917]">
              <Phone size={18} strokeWidth={2} className="text-[#78716C] shrink-0" />
              <span>{user.phone || "No phone set"}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[#1C1917]">
              <MapPin size={18} strokeWidth={2} className="text-[#78716C] shrink-0" />
              <span className="truncate">
                {user.address || "Mohammadpur, Dhaka"}
              </span>
            </div>
          </div>
        )}

        <div className="border-t border-[#F1EDE8] pt-4 flex flex-wrap gap-3">
          {isShopOwner ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-[#FFFBF5] border border-[#F1EDE8] hover:border-[#EA580C] text-sm font-semibold text-[#1C1917]"
            >
              <LayoutDashboard size={17} strokeWidth={2} />
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/"
                className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-[#FFFBF5] border border-[#F1EDE8] hover:border-[#EA580C] text-sm font-semibold text-[#1C1917]"
              >
                <StoreIcon size={17} strokeWidth={2} />
                Browse Stores
              </Link>
              <Link
                href="/cart"
                className="inline-flex items-center gap-2 h-11 px-4 rounded-[14px] bg-[#FFFBF5] border border-[#F1EDE8] hover:border-[#EA580C] text-sm font-semibold text-[#1C1917]"
              >
                <ShoppingBag size={17} strokeWidth={2} />
                My Cart
              </Link>
            </>
          )}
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

      {/* Customer Order Stats & History */}
      {!isShopOwner && (
        <>
          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            <div className="card-surface p-4">
              <p className="text-xs text-[#78716C]">Total Orders</p>
              <p className="text-2xl font-semibold text-[#1C1917] mt-1">
                {orderStats.totalCount}
              </p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-[#78716C]">Active Orders</p>
              <p className="text-2xl font-semibold text-[#EA580C] mt-1">
                {orderStats.activeCount}
              </p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-[#78716C]">Total Spent</p>
              <p className="text-2xl font-semibold text-[#16A34A] mt-1">
                ৳{orderStats.totalSpent}
              </p>
            </div>
          </div>

          {orderStats.latestActive && (
            <section className="rounded-[20px] bg-[#FFE8D6] border border-[#F1EDE8] p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#EA580C]">
                  Active Order in Progress
                </p>
                <p className="text-base font-semibold text-[#1C1917]">
                  {orderStats.latestActive.store_name} (#PG-
                  {orderStats.latestActive.id}) &bull;{" "}
                  {orderStats.latestActive.status_display ||
                    orderStats.latestActive.status}
                </p>
              </div>
              <Link
                href={`/orders/${orderStats.latestActive.id}`}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
              >
                Track Live
                <ArrowRight size={17} strokeWidth={2} />
              </Link>
            </section>
          )}

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-[#1C1917]">
                Order History
              </h2>

              <div className="flex items-center gap-2">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "active", label: "Active" },
                    { id: "completed", label: "Completed" },
                  ] as const
                ).map((tab) => {
                  const active = historyFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHistoryFilter(tab.id)}
                      className={`h-9 px-4 rounded-full text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-[#EA580C] text-white border-[#EA580C]"
                          : "bg-white text-[#78716C] border-[#F1EDE8]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {ordersLoading ? (
              <div className="card-surface p-8 text-center text-sm text-[#78716C]">
                Loading order history...
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="card-surface p-8 flex flex-col items-center text-center space-y-3">
                <EmptyOrdersIllustration className="w-32 h-32" />
                <p className="text-base font-semibold text-[#1C1917]">
                  No orders yet
                </p>
                <p className="text-sm text-[#78716C] max-w-sm">
                  Your past and active orders will appear here once you order
                  from a store.
                </p>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-[14px] bg-[#EA580C] text-white text-sm font-semibold"
                >
                  Explore Restaurants
                  <ArrowRight size={17} strokeWidth={2} />
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredHistory.map((order) => (
                  <motion.div
                    key={order.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Link
                      href={`/orders/${order.id}`}
                      className="block card-surface p-5 hover:border-[#EA580C]/50 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="w-11 h-11 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center shrink-0">
                            <ReceiptText size={20} strokeWidth={2} />
                          </span>
                          <div>
                            <p className="text-base font-semibold text-[#1C1917]">
                              {order.store_name}{" "}
                              <span className="text-sm font-medium text-[#78716C]">
                                (#PG-{order.id})
                              </span>
                            </p>
                            <p className="text-xs text-[#78716C] flex items-center gap-1 mt-0.5">
                              <Clock size={13} strokeWidth={2} />
                              {new Date(order.created_at).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold">
                            {order.status_display || order.status}
                          </span>
                          <span className="text-base font-semibold text-[#1C1917]">
                            ৳{order.total_amount}
                          </span>
                          <ArrowRight
                            size={18}
                            strokeWidth={2}
                            className="text-[#78716C]"
                          />
                        </div>
                      </div>

                      {order.items && order.items.length > 0 && (
                        <p className="mt-3 pt-3 border-t border-[#F1EDE8] text-xs text-[#78716C]">
                          {order.items
                            .map(
                              (i) =>
                                `${i.quantity}x ${i.item_name || i.menu_item_name}`
                            )
                            .join(", ")}
                        </p>
                      )}
                    </Link>
                  </motion.div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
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
