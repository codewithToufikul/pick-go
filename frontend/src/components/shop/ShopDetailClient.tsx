"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Truck,
  Utensils,
} from "lucide-react";
import { fetchShopById, fetchShopItems } from "@/lib/api";
import {
  MOCK_MENU_ITEMS,
  MOCK_SHOPS,
  type MockMenuItem,
  type MockShop,
} from "@/lib/mock-data";
import { useCart } from "@/hooks/useCart";

export function ShopDetailClient({ shopId }: { shopId: string }) {
  const [shop, setShop] = useState<MockShop>(
    MOCK_SHOPS.find((s) => s.id === shopId) ?? MOCK_SHOPS[0]
  );
  const [menuItems, setMenuItems] = useState<MockMenuItem[]>(
    MOCK_MENU_ITEMS.filter((m) => m.shopId === shopId)
  );
  const { items: cartItems, totalItems, subtotal, addItem, updateQuantity } =
    useCart();

  useEffect(() => {
    let active = true;
    Promise.all([fetchShopById(shopId), fetchShopItems(shopId)]).then(
      ([shopData, itemsData]) => {
        if (!active) return;
        if (shopData) setShop(shopData);
        if (itemsData.length > 0) setMenuItems(itemsData);
      }
    );
    return () => {
      active = false;
    };
  }, [shopId]);

  function getQuantity(itemId: string) {
    return cartItems.find((i) => i.id === itemId)?.quantity ?? 0;
  }

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#78716C] hover:text-[#1C1917] transition-colors"
      >
        <ArrowLeft size={18} strokeWidth={2} />
        Back to Restaurants
      </Link>

      {/* Shop Hero */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="card-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5"
        style={{ backgroundColor: shop.tintBg }}
      >
        <div className="w-20 h-20 rounded-[20px] bg-white flex items-center justify-center text-[#EA580C] shrink-0 shadow-[0_4px_16px_rgba(0,0,0,0.06)]">
          <Utensils size={32} strokeWidth={2} />
        </div>

        <div className="flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              {shop.name}
            </h1>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-xs font-semibold text-[#16A34A]">
              Open Now
            </span>
          </div>

          <p className="text-sm text-[#78716C] flex items-center gap-1.5">
            <MapPin size={15} strokeWidth={2} className="text-[#EA580C]" />
            {shop.address}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs sm:text-sm font-medium text-[#1C1917]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white">
              <Star
                size={15}
                strokeWidth={2}
                className="text-[#EA580C] fill-[#EA580C]"
              />
              {shop.rating} ({shop.reviewCount})
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white">
              <Clock size={15} strokeWidth={2} className="text-[#78716C]" />
              {shop.deliveryTime}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#16A34A]">
              <Truck size={15} strokeWidth={2} />
              {shop.deliveryFee === 0
                ? "Free Delivery"
                : `Delivery ৳${shop.deliveryFee}`}
            </span>
          </div>
        </div>
      </motion.section>

      {/* Menu + Sticky Cart Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Menu List */}
        <section className="lg:col-span-8 space-y-4">
          <h2 className="text-xl font-semibold text-[#1C1917]">Menu</h2>

          <div className="space-y-3">
            {menuItems.map((item) => {
              const qty = getQuantity(item.id);
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="card-surface p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className="w-16 h-16 rounded-[14px] flex items-center justify-center text-[#EA580C] shrink-0 overflow-hidden"
                      style={{ backgroundColor: item.tintBg }}
                    >
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Utensils size={22} strokeWidth={2} />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-semibold text-base text-[#1C1917]">
                        {item.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#78716C] line-clamp-2">
                        {item.description}
                      </p>
                      <p className="text-sm font-semibold text-[#1C1917] pt-0.5">
                        ৳{item.price}
                      </p>
                    </div>
                  </div>

                  {qty === 0 ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() =>
                        addItem({
                          id: item.id,
                          shopId: shop.id,
                          shopName: shop.name,
                          name: item.name,
                          price: item.price,
                          tintBg: item.tintBg,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 h-12 px-4 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold shrink-0 transition-colors"
                    >
                      <Plus size={18} strokeWidth={2} />
                      Add
                    </motion.button>
                  ) : (
                    <div className="inline-flex items-center gap-2 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] p-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.name}`}
                        onClick={() => updateQuantity(item.id, -1)}
                        className="w-10 h-10 rounded-[10px] bg-white border border-[#F1EDE8] flex items-center justify-center text-[#1C1917] hover:border-[#EA580C]"
                      >
                        <Minus size={16} strokeWidth={2} />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.name}`}
                        onClick={() => updateQuantity(item.id, 1)}
                        className="w-10 h-10 rounded-[10px] bg-[#EA580C] text-white flex items-center justify-center"
                      >
                        <Plus size={16} strokeWidth={2} />
                      </button>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>

          {shop.reviews && shop.reviews.length > 0 && (
            <div className="pt-4 space-y-3">
              <h2 className="text-xl font-semibold text-[#1C1917]">
                Customer Reviews ({shop.reviews.length})
              </h2>
              <div className="space-y-3">
                {shop.reviews.map((rev) => (
                  <div key={rev.id} className="card-surface p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#1C1917]">
                        {rev.customerName}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C]">
                        <Star
                          size={14}
                          strokeWidth={2}
                          className="fill-[#EA580C]"
                        />
                        {rev.rating}/5
                      </span>
                    </div>
                    {rev.storeStatus && (
                      <p className="text-xs font-medium text-[#16A34A]">
                        {rev.storeStatus}
                      </p>
                    )}
                    {rev.review && (
                      <p className="text-sm text-[#78716C]">{rev.review}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Desktop Sticky Cart Summary */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-24">
          <div className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#1C1917]">
                Your Cart
              </h2>
              <span className="text-xs font-medium text-[#78716C]">
                {totalItems} {totalItems === 1 ? "item" : "items"}
              </span>
            </div>

            {cartItems.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <div className="w-12 h-12 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center mx-auto">
                  <ShoppingBag size={22} strokeWidth={2} />
                </div>
                <p className="text-sm text-[#78716C]">
                  Add items from the menu to start your order.
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-[#F1EDE8] max-h-64 overflow-y-auto">
                  {cartItems.map((item) => (
                    <li
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="text-[#1C1917] truncate">
                        {item.quantity}x {item.name}
                      </span>
                      <span className="font-semibold text-[#1C1917] shrink-0">
                        ৳{item.price * item.quantity}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-[#F1EDE8] pt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#78716C]">
                    <span>Subtotal</span>
                    <span>৳{subtotal}</span>
                  </div>
                  <div className="flex justify-between text-[#16A34A]">
                    <span>Delivery</span>
                    <span>Free</span>
                  </div>
                  <div className="flex justify-between font-semibold text-base text-[#1C1917] pt-1">
                    <span>Total</span>
                    <span>৳{subtotal}</span>
                  </div>
                </div>

                <Link
                  href="/cart"
                  className="w-full inline-flex items-center justify-center gap-2 h-12 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
                >
                  Go to Cart
                  <ArrowRight size={18} strokeWidth={2} />
                </Link>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
