"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Star,
  Truck,
  UserCheck,
} from "lucide-react";
import {
  completeFinalPayment,
  fetchOrderTrack,
  submitOrderFeedback,
  verifyAdvancePayment,
  type BackendOrderTracking,
} from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";
import { MOCK_ORDERS, type MockOrder } from "@/lib/mock-data";

const FALLBACK_STEPS: MockOrder["status"][] = [
  "Order Placed",
  "Confirmed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
];

export function OrderTrackingClient({ orderId }: { orderId: string }) {
  const [order, setOrder] = useState<MockOrder>(MOCK_ORDERS[0]);
  const [tracking, setTracking] = useState<BackendOrderTracking | null>(null);
  const [advanceTxId, setAdvanceTxId] = useState("");
  const [isVerifyingAdvance, setIsVerifyingAdvance] = useState(false);
  const [isCompletingBalance, setIsCompletingBalance] = useState(false);

  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [storeStatus, setStoreStatus] = useState("Fast & Fresh");
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const loadTracking = useCallback(async () => {
    const tokens = getStoredTokens();
    const res = await fetchOrderTrack(orderId, tokens?.access);
    setOrder(res.order);
    setTracking(res.tracking ?? null);
  }, [orderId]);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    fetchOrderTrack(orderId, tokens?.access).then((res) => {
      if (!active) return;
      setOrder(res.order);
      setTracking(res.tracking ?? null);
    });
    return () => {
      active = false;
    };
  }, [orderId]);

  const fallbackIndex = Math.max(FALLBACK_STEPS.indexOf(order.status), 0);
  const timeline = tracking?.timeline
    ? tracking.timeline
    : FALLBACK_STEPS.map((label, idx) => ({
        status: label,
        label,
        completed: idx < fallbackIndex,
        current: idx === fallbackIndex,
      }));

  const isCompletedOrder =
    tracking?.current_status === "delivered" ||
    tracking?.current_status === "picked_up";

  async function handleVerifyAdvance(e: FormEvent) {
    e.preventDefault();
    if (!tracking || isVerifyingAdvance) return;

    const tokens = getStoredTokens();
    if (!tokens) return;

    setActionError("");
    setActionMessage("");
    setIsVerifyingAdvance(true);

    try {
      const res = await verifyAdvancePayment(
        String(tracking.order_id),
        {
          paid_amount: Number(tracking.payment_summary.advance_amount),
          payment_method: "bkash",
          transaction_id: advanceTxId.trim() || `PG-ADV-${tracking.order_id}`,
        },
        tokens.access
      );
      setActionMessage(res.message);
      await loadTracking();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Failed to verify 50% advance payment."
      );
    } finally {
      setIsVerifyingAdvance(false);
    }
  }

  async function handleCompleteBalance() {
    if (!tracking || isCompletingBalance) return;
    const tokens = getStoredTokens();
    if (!tokens) return;

    setActionError("");
    setActionMessage("");
    setIsCompletingBalance(true);

    try {
      const res = await completeFinalPayment(
        String(tracking.order_id),
        {
          payment_method: "cash_on_delivery",
          transaction_id: `PG-BAL-${tracking.order_id}`,
        },
        tokens.access
      );
      setActionMessage(res.message);
      await loadTracking();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Failed to complete remaining balance payment."
      );
    } finally {
      setIsCompletingBalance(false);
    }
  }

  async function handleSubmitFeedback(e: FormEvent) {
    e.preventDefault();
    if (!tracking || isSubmittingFeedback) return;

    const tokens = getStoredTokens();
    if (!tokens) return;

    setActionError("");
    setActionMessage("");
    setIsSubmittingFeedback(true);

    try {
      const res = await submitOrderFeedback(
        String(tracking.order_id),
        {
          rating,
          review: review.trim(),
          store_status: storeStatus.trim(),
        },
        tokens.access
      );
      setFeedbackSent(true);
      setActionMessage(res.message);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to submit feedback."
      );
    } finally {
      setIsSubmittingFeedback(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/orders"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#78716C] hover:text-[#1C1917]"
      >
        <ArrowLeft size={18} strokeWidth={2} />
        Back to Orders
      </Link>

      {actionMessage && (
        <div
          role="status"
          className="p-3.5 rounded-[14px] bg-[#16A34A]/10 text-[#16A34A] text-sm font-medium flex items-center gap-2"
        >
          <CheckCircle2 size={18} strokeWidth={2} />
          {actionMessage}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          aria-live="polite"
          className="p-3.5 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] text-sm font-medium"
        >
          {actionError}
        </div>
      )}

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
          {tracking
            ? tracking.current_status_display
            : `Arriving in ${order.etaMinutes} min`}
        </div>
      </motion.section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 5-step Vertical Timeline */}
        <section className="lg:col-span-6 card-surface p-5 sm:p-6 space-y-5">
          <h2 className="text-lg font-semibold text-[#1C1917]">
            Order Progress
          </h2>

          <ol className="space-y-4">
            {timeline.map((step, index) => (
              <li key={step.status} className="flex items-start gap-3.5">
                <div className="flex flex-col items-center">
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                      step.completed && !step.current
                        ? "bg-[#16A34A] border-[#16A34A] text-white"
                        : step.current
                          ? "bg-[#EA580C] border-[#EA580C] text-white"
                          : "bg-white border-[#F1EDE8] text-[#78716C]"
                    }`}
                  >
                    {step.completed && !step.current ? (
                      <Check size={15} strokeWidth={2.5} />
                    ) : (
                      index + 1
                    )}
                  </span>
                  {index < timeline.length - 1 && (
                    <span
                      className={`w-0.5 h-7 mt-1 ${
                        step.completed ? "bg-[#16A34A]" : "bg-[#F1EDE8]"
                      }`}
                    />
                  )}
                </div>

                <div className="pt-1">
                  <p
                    className={`text-sm font-semibold ${
                      step.current
                        ? "text-[#EA580C]"
                        : step.completed
                          ? "text-[#1C1917]"
                          : "text-[#78716C]"
                    }`}
                  >
                    {step.label}
                  </p>
                  {step.current && (
                    <p className="text-xs text-[#78716C] mt-0.5">
                      Current order stage.
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>

          {/* 50% Advance Payment Action */}
          {tracking &&
            tracking.payment_summary.payment_status === "unpaid" &&
            !tracking.is_cancelled && (
              <form
                onSubmit={handleVerifyAdvance}
                className="border-t border-[#F1EDE8] pt-4 space-y-3"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#1C1917]">
                    50% Advance Payment Required
                  </span>
                  <span className="font-bold text-[#EA580C]">
                    ৳{tracking.payment_summary.advance_amount}
                  </span>
                </div>
                <input
                  type="text"
                  value={advanceTxId}
                  onChange={(e) => setAdvanceTxId(e.target.value)}
                  placeholder="Transaction ID (optional)"
                  className="w-full h-11 px-3.5 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
                />
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  disabled={isVerifyingAdvance}
                  className="w-full h-11 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
                >
                  {isVerifyingAdvance
                    ? "Verifying..."
                    : `Verify 50% Advance (\u09F3${tracking.payment_summary.advance_amount})`}
                </motion.button>
              </form>
            )}
        </section>

        {/* Rider + Map Preview + Feedback */}
        <div className="lg:col-span-6 space-y-5">
          {/* Payment Summary (when connected to backend) */}
          {tracking && (
            <section className="card-surface p-5 space-y-2 text-sm">
              <div className="flex items-center justify-between pb-2 border-b border-[#F1EDE8]">
                <h2 className="text-base font-semibold text-[#1C1917]">
                  Payment Summary
                </h2>
                <span className="px-3 py-0.5 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold">
                  {tracking.payment_summary.payment_status_display}
                </span>
              </div>
              <div className="flex justify-between text-[#78716C]">
                <span>Total Amount</span>
                <span>৳{tracking.payment_summary.total_amount}</span>
              </div>
              <div className="flex justify-between text-[#16A34A]">
                <span>Paid Amount</span>
                <span>৳{tracking.payment_summary.paid_amount}</span>
              </div>
              <div className="flex justify-between font-semibold text-[#1C1917]">
                <span>Remaining Due</span>
                <span>৳{tracking.payment_summary.due_amount}</span>
              </div>
              {tracking.payment_summary.payment_status === "partial" &&
                !tracking.is_cancelled && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    disabled={isCompletingBalance}
                    onClick={() => void handleCompleteBalance()}
                    className="w-full mt-2 h-11 rounded-[14px] bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors"
                  >
                    {isCompletingBalance
                      ? "Completing..."
                      : `Pay Remaining 50% (\u09F3${tracking.payment_summary.due_amount})`}
                  </motion.button>
                )}
            </section>
          )}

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

            <div className="rounded-[16px] bg-[#FFE8D6]/55 border border-[#F1EDE8] h-44 p-5 flex flex-col justify-between">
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

          {/* Customer Feedback Form */}
          {isCompletedOrder && !feedbackSent && (
            <form
              onSubmit={handleSubmitFeedback}
              className="card-surface p-5 space-y-4"
            >
              <h2 className="text-base font-semibold text-[#1C1917]">
                Leave Feedback
              </h2>

              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Rate ${value} stars`}
                    onClick={() => setRating(value)}
                    className="p-1"
                  >
                    <Star
                      size={22}
                      strokeWidth={2}
                      className={
                        value <= rating
                          ? "text-[#EA580C] fill-[#EA580C]"
                          : "text-[#F1EDE8]"
                      }
                    />
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={storeStatus}
                onChange={(e) => setStoreStatus(e.target.value)}
                placeholder="Store status (e.g. Fast & Fresh)"
                className="w-full h-11 px-3.5 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
              />

              <textarea
                rows={3}
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder="Write a quick review..."
                className="w-full p-3.5 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm text-[#1C1917] focus:outline-none focus:border-[#EA580C]"
              />

              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={isSubmittingFeedback}
                className="w-full h-11 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
              >
                {isSubmittingFeedback ? "Submitting..." : "Submit Feedback"}
              </motion.button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
