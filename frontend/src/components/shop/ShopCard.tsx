"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, Coffee, Flame, Pizza, Star, Utensils } from "lucide-react";
import type { MockShop } from "@/lib/mock-data";

const ICON_MAP = {
  flame: Flame,
  utensils: Utensils,
  pizza: Pizza,
  coffee: Coffee,
};

export function ShopCard({ shop }: { shop: MockShop }) {
  const Icon = ICON_MAP[shop.iconName] ?? Utensils;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      whileTap={{ scale: 0.98 }}
    >
      <Link
        href={`/shop/${shop.id}`}
        className="block card-surface overflow-hidden hover:border-[#EA580C]/40 transition-colors"
      >
        {/* Solid color block + Lucide line icon */}
        <div
          className="relative h-36 flex items-center justify-center"
          style={{ backgroundColor: shop.tintBg }}
        >
          <span
            className={`absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-semibold ${
              shop.badge === "Free Delivery"
                ? "bg-[#16A34A] text-white"
                : "bg-white text-[#1C1917]"
            }`}
          >
            {shop.badge}
          </span>
          <div className="w-16 h-16 rounded-[18px] bg-white/90 flex items-center justify-center text-[#EA580C] shadow-[0_4px_16px_rgba(0,0,0,0.06)]">
            <Icon size={28} strokeWidth={2} />
          </div>
        </div>

        {/* Details */}
        <div className="p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-base text-[#1C1917] leading-snug">
              {shop.name}
            </h3>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#1C1917] shrink-0">
              <Star
                size={16}
                strokeWidth={2}
                className="text-[#EA580C] fill-[#EA580C]"
              />
              {shop.rating}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-[#78716C]">
            <span className="inline-flex items-center gap-1">
              <Clock size={14} strokeWidth={2} />
              {shop.deliveryTime}
            </span>
            <span>
              {shop.deliveryFee === 0
                ? "Free delivery"
                : `Delivery ৳${shop.deliveryFee}`}
            </span>
          </div>

          <div className="pt-2 border-t border-[#F1EDE8] flex items-center justify-between text-sm">
            <span className="text-[#78716C]">From</span>
            <span className="font-semibold text-[#1C1917]">
              ৳{shop.fromPrice}
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
