"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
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

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<ShopCategory>("All");
  const [shops, setShops] = useState<MockShop[]>(MOCK_SHOPS);

  useEffect(() => {
    let active = true;
    fetchShops().then((data) => {
      if (active) setShops(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const results = useMemo(() => {
    return shops.filter((shop) => {
      const matchesCat = category === "All" || shop.category === category;
      const matchesQuery =
        query.trim() === "" ||
        shop.name.toLowerCase().includes(query.toLowerCase()) ||
        shop.category.toLowerCase().includes(query.toLowerCase()) ||
        shop.address.toLowerCase().includes(query.toLowerCase());
      return matchesCat && matchesQuery;
    });
  }, [shops, category, query]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
        Search Restaurants
      </h1>

      <search>
        <div className="relative">
          <Search
            size={20}
            strokeWidth={2}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[#78716C] pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by shop name, dish category, or area..."
            aria-label="Search by shop name, dish category, or area"
            className="w-full h-12 pl-11 pr-4 bg-white border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
          />
        </div>
      </search>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`h-10 px-5 rounded-full text-sm font-medium shrink-0 border transition-colors ${
                active
                  ? "bg-[#EA580C] text-white border-[#EA580C]"
                  : "bg-white text-[#1C1917] border-[#F1EDE8]"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {results.length === 0 ? (
        <div className="card-surface p-8 text-center text-sm text-[#78716C]">
          No restaurants matched &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {results.map((shop) => (
            <ShopCard key={shop.id} shop={shop} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="card-surface p-8 text-center text-sm text-[#78716C]">
            Loading search...
          </div>
        }
      >
        <SearchContent />
      </Suspense>
    </AppShell>
  );
}
