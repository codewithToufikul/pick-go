import { Suspense, type ReactNode } from "react";
import { TopNav } from "@/components/layout/TopNav";
import { BottomNav } from "@/components/layout/BottomNav";
import { Footer } from "@/components/layout/Footer";
import { CartBar } from "@/components/cart/CartBar";
import { SwitchShopModal } from "@/components/cart/SwitchShopModal";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF5]">
      <Suspense fallback={<div className="h-16 border-b border-[#F1EDE8]" />}>
        <TopNav />
      </Suspense>
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 pt-5 pb-32 md:pb-10">
        {children}
      </main>
      <Suspense fallback={null}>
        <CartBar />
        <BottomNav />
        <SwitchShopModal />
      </Suspense>
      <Footer />
    </div>
  );
}
