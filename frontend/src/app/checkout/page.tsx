"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Banknote, CheckCircle2, CreditCard, MapPin, Smartphone } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { submitOrder } from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";

type PaymentOption = "COD" | "bKash" | "Card";

const PAYMENT_OPTIONS: {
  id: PaymentOption;
  label: string;
  subtitle: string;
  icon: typeof Banknote;
}[] = [
  {
    id: "COD",
    label: "Cash on Delivery (COD)",
    subtitle: "Pay in cash when your rider arrives",
    icon: Banknote,
  },
  {
    id: "bKash",
    label: "bKash",
    subtitle: "Instant mobile wallet payment",
    icon: Smartphone,
  },
  {
    id: "Card",
    label: "Credit / Debit Card",
    subtitle: "Visa, Mastercard, or Nexus",
    icon: CreditCard,
  },
];

function CheckoutContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { items, subtotal, deliveryFee, total, clearCart } = useCart();
  const [address, setAddress] = useState(
    user?.address || "House 14, Road 6, Mohammadpur, Dhaka"
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentOption>("COD");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleConfirmOrder(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    const tokens = getStoredTokens();
    const firstShop = items[0];

    const created = await submitOrder(
      {
        shopId: firstShop?.shopId ?? "1",
        shopName: firstShop?.shopName ?? "Burger Lab",
        deliveryAddress: address,
        paymentMethod,
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          unitPrice: i.price,
        })),
        subtotal,
        deliveryFee,
        total,
      },
      tokens?.access
    );

    clearCart();
    router.push(`/orders/${created.id}`);
  }

  return (
    <form onSubmit={handleConfirmOrder} className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
        Checkout
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Delivery Address */}
          <section className="card-surface p-5 space-y-3">
            <label
              htmlFor="delivery-address"
              className="flex items-center gap-2 text-base font-semibold text-[#1C1917]"
            >
              <MapPin size={20} strokeWidth={2} className="text-[#EA580C]" />
              Delivery Address
            </label>
            <input
              id="delivery-address"
              name="delivery_address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
            />
          </section>

          {/* Payment Methods */}
          <fieldset className="card-surface p-5 space-y-3">
            <legend className="text-base font-semibold text-[#1C1917] px-1">
              Payment Method
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PAYMENT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = paymentMethod === option.id;
                return (
                  <label
                    key={option.id}
                    className={`cursor-pointer p-4 rounded-[16px] border transition-colors flex flex-col gap-2 ${
                      selected
                        ? "border-[#EA580C] bg-[#FFE8D6]/45"
                        : "border-[#F1EDE8] bg-white hover:border-[#EA580C]/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={option.id}
                      checked={selected}
                      onChange={() => setPaymentMethod(option.id)}
                      className="sr-only"
                    />
                    <div className="flex items-center justify-between">
                      <Icon
                        size={20}
                        strokeWidth={2}
                        className={
                          selected ? "text-[#EA580C]" : "text-[#78716C]"
                        }
                      />
                      {selected && (
                        <CheckCircle2
                          size={18}
                          strokeWidth={2}
                          className="text-[#EA580C]"
                        />
                      )}
                    </div>
                    <span className="text-sm font-semibold text-[#1C1917]">
                      {option.label}
                    </span>
                    <span className="text-xs text-[#78716C]">
                      {option.subtitle}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Items List */}
          <section className="card-surface p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#1C1917]">
              Order Items
            </h2>
            {items.length === 0 ? (
              <p className="text-sm text-[#78716C]">No items in cart.</p>
            ) : (
              <ul className="divide-y divide-[#F1EDE8]">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="text-[#1C1917]">
                      {item.quantity}x {item.name}
                    </span>
                    <span className="font-semibold text-[#1C1917]">
                      ৳{item.price * item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Order Summary */}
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
              <div className="flex justify-between text-[#16A34A]">
                <span>Delivery</span>
                <span>Free</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#1C1917] pt-2 border-t border-[#F1EDE8]">
                <span>Total</span>
                <span>৳{total}</span>
              </div>
            </div>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={isSubmitting || items.length === 0}
              className="w-full h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {isSubmitting
                ? "Confirming..."
                : `Confirm Order \u2022 \u09F3${total}`}
            </motion.button>
          </div>
        </aside>
      </div>
    </form>
  );
}

export default function CheckoutPage() {
  return (
    <AppShell>
      <RequireAuth>
        <CheckoutContent />
      </RequireAuth>
    </AppShell>
  );
}
