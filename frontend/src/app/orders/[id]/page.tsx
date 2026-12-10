import { Suspense } from "react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { OrderTrackingClient } from "@/components/orders/OrderTrackingClient";

async function OrderTrackingContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderTrackingClient orderId={id} />;
}

export default function OrderTrackingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <AppShell>
      <RequireAuth>
        <Suspense
          fallback={
            <div className="card-surface p-8 text-center text-sm text-[#78716C]">
              Loading order tracking...
            </div>
          }
        >
          <OrderTrackingContent params={params} />
        </Suspense>
      </RequireAuth>
    </AppShell>
  );
}
