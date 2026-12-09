"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Search, Tag, Truck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { HeroDeliveryIllustration } from "@/components/illustrations/FlatIllustrations";
import { ShopCard } from "@/components/shop/ShopCard";
import { fetchShops } from "@/lib/api";
import {
  MOCK_SHOPS,
  type MockShop,
  type ShopCategory,
} from "@/lib/mock-data";

const CATEGORIES: ShopCategory[] = [
  "All",
  "Pizza",
  "Burger",
  "Biryani",
  "Dessert",
  "Drinks",
];

export default function HomePage() {
  const [shops, setShops] = useState<MockShop[]>(MOCK_SHOPS);
  const [activeCategory, setActiveCategory] = useState<ShopCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;
    fetchShops().then((data) => {
      if (active) setShops(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredShops = useMemo(() => {
    return shops.filter((shop) => {
      const matchesCategory =
        activeCategory === "All" || shop.category === activeCategory;
      const matchesQuery =
        searchQuery.trim() === "" ||
        shop.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        shop.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesQuery;
    });
  }, [shops, activeCategory, searchQuery]);

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Mobile Search Bar */}
        <search className="md:hidden block">
          <div className="relative">
            <Search
              size={20}
              strokeWidth={2}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78716C] pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants or dishes..."
              aria-label="Search restaurants or dishes"
              className="w-full h-12 pl-11 pr-4 bg-white border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#EA580C]"
            />
          </div>
        </search>

        {/* Hero Section */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
        >
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold">
              <Truck size={15} strokeWidth={2} />
              Fast Delivery in Dhaka
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[#1C1917] leading-[1.15]">
              Hungry? Pick it.
              <span className="block text-[#EA580C]">Go get it.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#78716C] max-w-lg leading-relaxed">
              Order fresh meals from local Dhaka favorites in Mohammadpur and
              Dhanmondi, and track your rider live from kitchen to doorstep.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.a
                href="#restaurants"
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors"
              >
                Explore Restaurants
                <ArrowRight size={18} strokeWidth={2} />
              </motion.a>

              <Link
                href="/orders/PG-2481"
                className="inline-flex items-center justify-center h-12 px-6 rounded-[14px] bg-white border border-[#F1EDE8] hover:border-[#EA580C] text-sm font-semibold text-[#1C1917] transition-colors"
              >
                Track Order
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[20px] bg-[#FFE8D6] p-6 flex flex-col items-center justify-center border border-[#F1EDE8]">
              <HeroDeliveryIllustration />
              <p className="mt-3 text-xs font-medium text-[#78716C] text-center">
                Average delivery time in Mohammadpur: 25 minutes
              </p>
            </div>
          </div>
        </motion.section>

        {/* Promo Banner */}
        <section
          id="offers"
          className="rounded-[20px] bg-[#EA580C] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="flex items-start sm:items-center gap-3.5">
            <span className="w-12 h-12 rounded-[14px] bg-white/15 flex items-center justify-center shrink-0">
              <Tag size={24} strokeWidth={2} />
            </span>
            <div>
              <p className="text-base sm:text-lg font-semibold">
                30% OFF First Order &bull; Use code PICK30
              </p>
              <p className="text-xs sm:text-sm text-white/85 mt-0.5">
                Valid on orders above ৳250 across all partner shops in Dhaka.
              </p>
            </div>
          </div>

          <Link
            href="/shop/1"
            className="inline-flex items-center justify-center gap-2 h-12 px-5 rounded-[14px] bg-white text-[#EA580C] text-sm font-semibold shrink-0 hover:bg-[#FFFBF5] transition-colors"
          >
            Order Now
            <ArrowRight size={18} strokeWidth={2} />
          </Link>
        </section>

        {/* Categories */}
        <section aria-label="Food categories" className="space-y-3">
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {CATEGORIES.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setActiveCategory(category)}
                  className={`h-10 px-5 rounded-full text-sm font-medium shrink-0 transition-colors border ${
                    isActive
                      ? "bg-[#EA580C] text-white border-[#EA580C]"
                      : "bg-white text-[#1C1917] border-[#F1EDE8] hover:border-[#EA580C]"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </section>

        {/* Popular Near You */}
        <section id="restaurants" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-semibold text-[#1C1917]">
              Popular Near You
            </h2>
            <Link
              href="/search"
              className="text-sm font-semibold text-[#EA580C] hover:underline"
            >
              View All
            </Link>
          </div>

          {filteredShops.length === 0 ? (
            <div className="card-surface p-8 text-center text-sm text-[#78716C]">
              No shops matched your filter. Try selecting All categories.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredShops.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
