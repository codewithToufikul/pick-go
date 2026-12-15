"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Clock, ReceiptText } from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { EmptyOrdersIllustration } from "@/components/illustrations/FlatIllustrations";
import { AppShell } from "@/components/layout/AppShell";
import { fetchOrders, type BackendOrder } from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";

function OrdersListContent() {
  const [orders, setOrders] = useState<BackendOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    if (!tokens) {
      Promise.resolve().then(() => {
        if (active) setIsLoading(false);
      });
      return () => {
        active = false;
      };
    }

    fetchOrders(tokens.access)
      .then((data) => {
        if (active) setOrders(data);
      })
      .catch(() => {
        if (active) setOrders([]);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="card-surface p-8 text-center text-sm text-[#78716C]">
        Loading your orders...
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="card-surface p-8 sm:p-12 flex flex-col items-center text-center space-y-4">
        <EmptyOrdersIllustration />
        <h1 className="text-2xl font-semibold text-[#1C1917]">No orders yet</h1>
        <p className="text-sm text-[#78716C] max-w-sm">
          Once you place an order, you can track every step from kitchen to
          doorstep here.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-[14px] bg-[#EA580C] text-white text-sm font-semibold"
        >
          Order Food
          <ArrowRight size={18} strokeWidth={2} />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
        My Orders
      </h1>

      <div className="space-y-3">
        {orders.map((order) => (
          <motion.div
            key={order.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Link
              href={`/orders/${order.id}`}
              className="block card-surface p-5 hover:border-[#EA580C]/50 transition-colors"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center">
                    <ReceiptText size={20} strokeWidth={2} />
                  </span>
                  <div>
                    <p className="text-base font-semibold text-[#1C1917]">
                      {order.store_name}{" "}
                      <span className="text-sm font-medium text-[#78716C]">
                        (#PG-{order.id})
                      </span>
                    </p>
                    <p className="text-xs text-[#78716C] flex items-center gap-1 mt-0.5">
                      <Clock size={13} strokeWidth={2} />
                      {new Date(order.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold">
                    {order.status_display || order.status}
                  </span>
                  <span className="text-base font-semibold text-[#1C1917]">
                    ৳{order.total_amount}
                  </span>
                  <ArrowRight
                    size={18}
                    strokeWidth={2}
                    className="text-[#78716C]"
                  />
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <AppShell>
      <RequireAuth>
        <OrdersListContent />
      </RequireAuth>
    </AppShell>
  );
}
