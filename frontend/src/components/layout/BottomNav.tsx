"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  ReceiptText,
  Search,
  ShoppingBag,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { userHasRole } from "@/types/user";

export function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { totalItems } = useCart();
  const isShopOwner = userHasRole(user, "shop_owner");

  const tabs = isShopOwner
    ? [
        { href: "/", label: "Home", icon: Home },
        { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { href: "/orders", label: "Orders", icon: ReceiptText },
        { href: "/profile", label: "Profile", icon: UserIcon },
      ]
    : [
        { href: "/", label: "Home", icon: Home },
        { href: "/search", label: "Search", icon: Search },
        { href: "/orders", label: "Orders", icon: ReceiptText },
        { href: "/cart", label: "Cart", icon: ShoppingBag },
      ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#F1EDE8] h-16 px-2 flex items-center justify-around"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive =
          tab.href === "/"
            ? pathname === "/"
            : pathname.startsWith(tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={`relative flex flex-col items-center justify-center min-w-[64px] h-12 rounded-[14px] text-xs font-medium transition-colors ${
              isActive ? "text-[#EA580C]" : "text-[#78716C]"
            }`}
          >
            <Icon size={22} strokeWidth={2} />
            <span className="mt-0.5">{tab.label}</span>
            {!isShopOwner && tab.href === "/cart" && totalItems > 0 && (
              <span className="absolute top-1 right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-bold flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
