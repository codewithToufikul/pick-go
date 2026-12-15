"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { userHasRole } from "@/types/user";

export function CartBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { totalItems, total } = useCart();

  if (
    userHasRole(user, "shop_owner") ||
    totalItems === 0 ||
    pathname === "/cart" ||
    pathname === "/checkout"
  ) {
    return null;
  }

  return (
    <div className="md:hidden fixed bottom-[72px] inset-x-4 z-30">
      <Link
        href="/cart"
        className="flex items-center justify-between h-12 px-4 rounded-[14px] bg-[#EA580C] text-white shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
      >
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <ShoppingBag size={20} strokeWidth={2} />
          <span>
            {totalItems} {totalItems === 1 ? "item" : "items"} in cart
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-sm font-bold">
          <span>৳{total}</span>
          <ArrowRight size={18} strokeWidth={2} />
        </div>
      </Link>
    </div>
  );
}
