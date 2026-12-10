import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";

export function Footer() {
  return (
    <footer className="hidden md:block bg-[#1C1917] text-white mt-16">
      <div className="max-w-[1200px] mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-[10px] bg-[#EA580C] text-white flex items-center justify-center">
              <UtensilsCrossed size={20} strokeWidth={2} />
            </span>
            <span className="font-bold text-lg">Pick&amp;Go</span>
          </div>
          <p className="text-sm text-[#A8A29E] leading-relaxed">
            Fast local food delivery across Dhaka. Order from top restaurants
            and track every step live.
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sm mb-3">Explore</h3>
          <ul className="space-y-2 text-sm text-[#A8A29E]">
            <li>
              <Link href="/" className="hover:text-white transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link
                href="/search"
                className="hover:text-white transition-colors"
              >
                Search Shops
              </Link>
            </li>
            <li>
              <Link
                href="/orders/PG-2481"
                className="hover:text-white transition-colors"
              >
                Track Order
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-sm mb-3">Account</h3>
          <ul className="space-y-2 text-sm text-[#A8A29E]">
            <li>
              <Link href="/login" className="hover:text-white transition-colors">
                Login
              </Link>
            </li>
            <li>
              <Link
                href="/register"
                className="hover:text-white transition-colors"
              >
                Create Account
              </Link>
            </li>
            <li>
              <Link
                href="/profile"
                className="hover:text-white transition-colors"
              >
                Profile
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-sm mb-3">Service Area</h3>
          <p className="text-sm text-[#A8A29E]">
            Mohammadpur, Dhanmondi, Lalmatia &amp; nearby Dhaka neighborhoods.
          </p>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-[#A8A29E]">
        &copy; 2026 Pick&amp;Go. All rights reserved.
      </div>
    </footer>
  );
}
