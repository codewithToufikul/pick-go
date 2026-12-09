"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Truck,
  UserCheck,
} from "lucide-react";
import { fetchOrderTrack } from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";
import { MOCK_ORDERS, type MockOrder } from "@/lib/mock-data";

const TIMELINE_STEPS: MockOrder["status"][] = [
  "Order Placed",
  "Confirmed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
];

export function OrderTrackingClient({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<MockOrder>(MOCK_ORDERS[0]);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    fetchOrderTrack(orderId, tokens?.access).then((data) => {
      if (active) setOrder(data);
    });
    return () => {
      active = false;
    };
  }, [orderId]);

  const currentStepIndex = Math.max(
    TIMELINE_STEPS.indexOf(order.status),
    0
  );

  return (
    <div className="space-y-6">
      <Link
        href="/orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#78716C] hover:text-[#1C1917]"
      >
        <ArrowLeft size={18} strokeWidth={2} />
        Back to Orders
      </Link>

      {/* Header */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="card-surface p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <p className="text-xs font-medium text-[#78716C]">Live Tracking</p>
          <h1 className="text-2xl font-semibold text-[#1C1917] mt-0.5">
            Order {order.orderNumber}
          </h1>
          <p className="text-sm text-[#78716C] mt-1">
            {order.shopName} &bull; {order.paymentMethod} &bull; ৳{order.total}
          </p>
        </div>

        <div className="px-4 py-2.5 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-center gap-2 text-sm font-semibold">
          <Clock size={18} strokeWidth={2} />
          Arriving in {order.etaMinutes} min
        </div>
      </motion.section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 5-step Vertical Timeline */}
        <section className="lg:col-span-6 card-surface p-5 sm:p-6 space-y-5">
          <h2 className="text-lg font-semibold text-[#1C1917]">
            Order Progress
          </h2>

          <ol className="space-y-4">
            {TIMELINE_STEPS.map((step, index) => {
              const isCompleted = index < currentStepIndex;
              const isCurrent = index === currentStepIndex;

              return (
                <li key={step} className="flex items-start gap-3.5">
                  <div className="flex flex-col items-center">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                        isCompleted
                          ? "bg-[#16A34A] border-[#16A34A] text-white"
                          : isCurrent
                            ? "bg-[#EA580C] border-[#EA580C] text-white"
                            : "bg-white border-[#F1EDE8] text-[#78716C]"
                      }`}
                    >
                      {isCompleted ? (
                        <Check size={15} strokeWidth={2.5} />
                      ) : (
                        index + 1
                      )}
                    </span>
                    {index < TIMELINE_STEPS.length - 1 && (
                      <span
                        className={`w-0.5 h-7 mt-1 ${
                          isCompleted ? "bg-[#16A34A]" : "bg-[#F1EDE8]"
                        }`}
                      />
                    )}
                  </div>

                  <div className="pt-1">
                    <p
                      className={`text-sm font-semibold ${
                        isCurrent
                          ? "text-[#EA580C]"
                          : isCompleted
                            ? "text-[#1C1917]"
                            : "text-[#78716C]"
                      }`}
                    >
                      {step}
                    </p>
                    {isCurrent && (
                      <p className="text-xs text-[#78716C] mt-0.5">
                        Your rider is on the way to your location.
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Rider + Map Preview */}
        <div className="lg:col-span-6 space-y-5">
          {/* Rider Card */}
          <section className="card-surface p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="w-12 h-12 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center shrink-0">
                <UserCheck size={22} strokeWidth={2} />
              </span>
              <div>
                <p className="text-xs text-[#78716C]">Delivery Rider</p>
                <p className="text-base font-semibold text-[#1C1917]">
                  {order.riderName}
                </p>
                <p className="text-xs text-[#78716C]">{order.riderPhone}</p>
              </div>
            </div>

            <a
              href={`tel:${order.riderPhone.replace(/\s+/g, "")}`}
              aria-label={`Call ${order.riderName}`}
              className="w-12 h-12 rounded-[14px] bg-[#EA580C] text-white flex items-center justify-center shrink-0"
            >
              <Phone size={20} strokeWidth={2} />
            </a>
          </section>

          {/* Flat Map Preview Area */}
          <section className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C1917]">
                Route Preview
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                <Navigation size={14} strokeWidth={2} />
                Live
              </span>
            </div>

            <div className="rounded-[16px] bg-[#FFE8D6]/55 border border-[#F1EDE8] h-48 p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-medium text-[#1C1917]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white">
                  <Truck size={14} strokeWidth={2} className="text-[#EA580C]" />
                  {order.shopName}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white">
                  <MapPin size={14} strokeWidth={2} className="text-[#16A34A]" />
                  Mohammadpur
                </span>
              </div>

              <div className="relative h-2 bg-white rounded-full overflow-hidden">
                <div className="h-full w-3/4 bg-[#EA580C] rounded-full" />
              </div>

              <p className="text-xs text-[#78716C]">
                Delivering to: {order.deliveryAddress}
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
