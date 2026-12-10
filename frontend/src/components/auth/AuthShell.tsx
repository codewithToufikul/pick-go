import Link from "next/link";
import type { ReactNode } from "react";
import { UtensilsCrossed } from "lucide-react";
import { AuthPanelIllustration } from "@/components/illustrations/FlatIllustrations";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#FFFBF5] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-[980px] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Form Card (440px max on desktop) */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-[440px] card-surface p-6 sm:p-8 space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5"
              aria-label="Pick&Go Home"
            >
              <span className="w-9 h-9 rounded-[10px] bg-[#EA580C] text-white flex items-center justify-center">
                <UtensilsCrossed size={20} strokeWidth={2} />
              </span>
              <span className="font-bold text-lg text-[#1C1917]">
                Pick&amp;Go
              </span>
            </Link>

            <div>
              <h1 className="text-2xl font-semibold text-[#1C1917]">{title}</h1>
              <p className="text-sm text-[#78716C] mt-1">{subtitle}</p>
            </div>

            {children}
          </div>
        </div>

        {/* Flat Illustration Panel (#FFE8D6) */}
        <div className="hidden lg:flex lg:col-span-6">
          <div className="w-full rounded-[20px] bg-[#FFE8D6] border border-[#F1EDE8] p-10 flex flex-col items-center text-center space-y-5">
            <AuthPanelIllustration />
            <div className="space-y-2 max-w-sm">
              <h2 className="text-xl font-semibold text-[#1C1917]">
                Fresh food, tracked live
              </h2>
              <p className="text-sm text-[#78716C]">
                Order from top Dhaka kitchens or manage your own shop menu and
                live orders from one place.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
