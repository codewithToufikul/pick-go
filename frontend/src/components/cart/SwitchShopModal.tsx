"use client";

import { AlertTriangle } from "lucide-react";
import { useCart } from "@/hooks/useCart";

export function SwitchShopModal() {
  const { items, pendingSwitchItem, confirmSwitchShop, cancelSwitchShop } =
    useCart();

  if (!pendingSwitchItem) return null;

  const currentShopName = items[0]?.shopName ?? "another shop";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="switch-shop-title"
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm card-surface p-6 space-y-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-[12px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center shrink-0">
            <AlertTriangle size={20} strokeWidth={2} />
          </span>
          <div>
            <h2
              id="switch-shop-title"
              className="text-base font-semibold text-[#1C1917]"
            >
              Replace your cart?
            </h2>
            <p className="text-xs text-[#78716C] mt-1 leading-relaxed">
              Your cart currently has items from{" "}
              <strong>{currentShopName}</strong>. Replacing it will clear your
              current cart and add{" "}
              <strong>{pendingSwitchItem.name}</strong> from{" "}
              <strong>{pendingSwitchItem.shopName}</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={cancelSwitchShop}
            className="h-10 px-4 rounded-[14px] bg-white border border-[#F1EDE8] text-xs font-semibold text-[#78716C] hover:text-[#1C1917]"
          >
            Keep Current
          </button>
          <button
            type="button"
            onClick={confirmSwitchShop}
            className="h-10 px-4 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
          >
            Replace Cart
          </button>
        </div>
      </div>
    </div>
  );
}
