import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ShopDetailClient } from "@/components/shop/ShopDetailClient";

async function ShopContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ShopDetailClient shopId={id} />;
}

export default function ShopPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="card-surface p-8 text-center text-sm text-[#78716C]">
            Loading shop menu...
          </div>
        }
      >
        <ShopContent params={params} />
      </Suspense>
    </AppShell>
  );
}
