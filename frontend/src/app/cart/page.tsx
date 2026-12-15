"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  MapPin,
  Minus,
  Plus,
  Tag,
  Trash2,
  Utensils,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { EmptyCartIllustration } from "@/components/illustrations/FlatIllustrations";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";

function CartContent() {
  const { user } = useAuth();
  const {
    items,
    subtotal,
    discount,
    promoCode,
    total,
    updateQuantity,
    removeItem,
    applyPromo,
    removePromo,
  } = useCart();
  const [promoInput, setPromoInput] = useState("");
  const [promoMessage, setPromoMessage] = useState("");
  const [promoError, setPromoError] = useState("");
  const address = user?.address || "House 14, Road 6, Mohammadpur, Dhaka";

  function handleApplyPromo(e: FormEvent) {
    e.preventDefault();
    setPromoError("");
    setPromoMessage("");
    const res = applyPromo(promoInput);
    if (res.ok) {
      setPromoMessage(res.message);
      setPromoInput("");
    } else {
      setPromoError(res.message);
    }
  }

  if (items.length === 0) {
    return (
      <div className="card-surface p-8 sm:p-12 flex flex-col items-center text-center space-y-4">
        <EmptyCartIllustration />
        <h1 className="text-2xl font-semibold text-[#1C1917]">
          Your cart is empty
        </h1>
        <p className="text-sm text-[#78716C] max-w-sm">
          Explore restaurants near Mohammadpur and add your favorite dishes to
          place an order.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
        >
          Browse Restaurants
          <ArrowRight size={18} strokeWidth={2} />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
        Your Cart
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {/* Delivery Address Card */}
          <div className="card-surface p-4 sm:p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-[12px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center shrink-0">
                <MapPin size={20} strokeWidth={2} />
              </span>
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  Delivery Address
                </p>
                <p className="text-sm sm:text-base font-semibold text-[#1C1917] mt-0.5">
                  {address}
                </p>
              </div>
            </div>
            <Link
              href="/profile"
              className="text-xs font-semibold text-[#EA580C] hover:underline shrink-0"
            >
              Edit
            </Link>
          </div>

          {/* Cart Items */}
          <div className="space-y-3">
            {items.map((item) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="card-surface p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-14 h-14 rounded-[14px] flex items-center justify-center text-[#EA580C] shrink-0"
                    style={{ backgroundColor: item.tintBg }}
                  >
                    <Utensils size={20} strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-[#78716C]">{item.shopName}</p>
                    <h2 className="font-semibold text-base text-[#1C1917] truncate">
                      {item.name}
                    </h2>
                    <p className="text-sm font-semibold text-[#EA580C]">
                      ৳{item.price * item.quantity}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center gap-1.5 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] p-1">
                    <button
                      type="button"
                      aria-label={`Decrease ${item.name}`}
                      onClick={() => updateQuantity(item.id, -1)}
                      className="w-9 h-9 rounded-[10px] bg-white border border-[#F1EDE8] flex items-center justify-center text-[#1C1917]"
                    >
                      <Minus size={15} strokeWidth={2} />
                    </button>
                    <span className="w-6 text-center text-sm font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${item.name}`}
                      onClick={() => updateQuantity(item.id, 1)}
                      className="w-9 h-9 rounded-[10px] bg-[#EA580C] text-white flex items-center justify-center"
                    >
                      <Plus size={15} strokeWidth={2} />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item.id)}
                    className="w-10 h-10 rounded-[12px] border border-[#F1EDE8] bg-white text-[#78716C] hover:text-[#EA580C] flex items-center justify-center"
                  >
                    <Trash2 size={17} strokeWidth={2} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-4">
          <div className="card-surface p-5 space-y-4">
            <h2 className="text-lg font-semibold text-[#1C1917]">
              Order Summary
            </h2>

            <div className="space-y-2 text-sm border-t border-[#F1EDE8] pt-3">
              <div className="flex justify-between text-[#78716C]">
                <span>Subtotal</span>
                <span>৳{subtotal}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#16A34A] font-medium">
                  <span>Promo ({promoCode})</span>
                  <span>-৳{discount}</span>
                </div>
              )}
              <div className="flex justify-between text-[#16A34A]">
                <span>Delivery</span>
                <span>Free</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#1C1917] pt-2 border-t border-[#F1EDE8]">
                <span>Total</span>
                <span>৳{total}</span>
              </div>
            </div>

            {promoCode ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-[12px] bg-[#16A34A]/10 text-xs font-semibold text-[#16A34A]">
                <span className="inline-flex items-center gap-1.5">
                  <Tag size={14} strokeWidth={2} />
                  {promoCode} applied
                </span>
                <button
                  type="button"
                  onClick={removePromo}
                  className="underline"
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyPromo} className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code (PICK30)"
                    className="flex-1 h-10 px-3 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[12px] text-xs text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
                  />
                  <button
                    type="submit"
                    className="h-10 px-3.5 rounded-[12px] bg-[#1C1917] text-white text-xs font-semibold"
                  >
                    Apply
                  </button>
                </div>
                {promoMessage && (
                  <p className="text-xs text-[#16A34A]">{promoMessage}</p>
                )}
                {promoError && (
                  <p className="text-xs text-[#EA580C]">{promoError}</p>
                )}
              </form>
            )}

            <Link
              href="/checkout"
              className="w-full inline-flex items-center justify-center gap-2 h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
            >
              Place Order
              <ArrowRight size={18} strokeWidth={2} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function CartPage() {
  return (
    <AppShell>
      <RequireAuth>
        <CartContent />
      </RequireAuth>
    </AppShell>
  );
}
