"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  LogOut,
  MapPin,
  Search,
  ShoppingBag,
  User as UserIcon,
  UtensilsCrossed,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { resolveUserAvatarUrl } from "@/lib/api";
import { userHasRole } from "@/types/user";

const DESKTOP_LINKS = [
  { href: "/", label: "Home" },
  { href: "/#restaurants", label: "Restaurants" },
  { href: "/#offers", label: "Offers" },
  { href: "/orders", label: "Track Order", customerOnly: true },
];

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { totalItems } = useCart();
  const [query, setQuery] = useState("");
  const avatarUrl = resolveUserAvatarUrl(user);

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(
      trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search"
    );
  }

  return (
    <header className="sticky top-0 z-40 bg-[#FFFBF5]/95 backdrop-blur-sm border-b border-[#F1EDE8]">
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex items-center gap-2.5 shrink-0"
          aria-label="Pick&Go Home"
        >
          <span className="w-10 h-10 rounded-[12px] bg-[#EA580C] text-white flex items-center justify-center">
            <UtensilsCrossed size={22} strokeWidth={2} />
          </span>
          <span className="font-bold text-xl tracking-tight text-[#1C1917]">
            Pick&amp;Go
          </span>
        </Link>

        {/* Desktop Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
        >
          {DESKTOP_LINKS.filter(
            (item) => !(item.customerOnly && userHasRole(user, "shop_owner"))
          ).map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.replace("/#", "/"));
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`transition-colors ${
                  isActive
                    ? "text-[#EA580C] font-semibold"
                    : "text-[#78716C] hover:text-[#1C1917]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Search Bar */}
        <search className="hidden md:block flex-1 max-w-xs">
          <form onSubmit={handleSearch} className="relative">
            <Search
              size={18}
              strokeWidth={2}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78716C] pointer-events-none"
            />
            <input
              type="search"
              name="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search food or shops..."
              aria-label="Search food or shops"
              className="w-full h-10 pl-10 pr-4 bg-white border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#EA580C]"
            />
          </form>
        </search>

        {/* Location + Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 text-sm text-[#1C1917] bg-white border border-[#F1EDE8] px-3 h-10 rounded-[14px]">
            <MapPin size={16} strokeWidth={2} className="text-[#EA580C]" />
            <span className="font-medium truncate max-w-[150px]">
              Mohammadpur, Dhaka
            </span>
          </div>

          <Link
            href={user ? "/profile" : "/login"}
            className="flex items-center gap-2 h-10 px-3 rounded-[14px] border border-[#F1EDE8] bg-white text-sm font-medium text-[#1C1917] hover:border-[#EA580C] transition-colors"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={user?.username ?? "Profile"}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover shrink-0"
              />
            ) : (
              <UserIcon size={18} strokeWidth={2} className="text-[#1C1917]" />
            )}
            <span className="hidden sm:inline truncate max-w-[140px]">
              {user
                ? `${user.first_name} ${user.last_name}`.trim() || user.username
                : "Login"}
            </span>
          </Link>

          {user && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Logout"
              title="Logout"
              className="flex items-center justify-center w-10 h-10 rounded-[14px] border border-[#F1EDE8] bg-white text-[#78716C] hover:text-[#EA580C] hover:border-[#EA580C] transition-colors"
            >
              <LogOut size={18} strokeWidth={2} />
            </button>
          )}

          {userHasRole(user, "shop_owner") ? (
            <Link
              href="/dashboard"
              className="hidden md:inline-flex items-center gap-2 h-10 px-4 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
            >
              <span>Dashboard</span>
            </Link>
          ) : (
            <Link
              href="/cart"
              className="hidden md:inline-flex items-center gap-2 h-10 px-4 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
            >
              <ShoppingBag size={18} strokeWidth={2} />
              <span>Cart</span>
              {totalItems > 0 && (
                <span className="px-1.5 py-0.5 text-xs rounded-full bg-white text-[#EA580C] font-bold">
                  {totalItems}
                </span>
              )}
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Location Sub-bar */}
      <div className="md:hidden px-4 pb-2.5 flex items-center gap-1.5 text-xs text-[#78716C]">
        <MapPin size={14} strokeWidth={2} className="text-[#EA580C]" />
        <span className="font-medium text-[#1C1917]">Mohammadpur, Dhaka</span>
      </div>
    </header>
  );
}
