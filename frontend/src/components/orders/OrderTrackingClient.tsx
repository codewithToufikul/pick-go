"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Star,
  Truck,
} from "lucide-react";
import {
  completeFinalPayment,
  fetchOrderTrack,
  submitOrderFeedback,
  verifyAdvancePayment,
  type BackendOrder,
  type BackendOrderTracking,
} from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";

export function OrderTrackingClient({ orderId }: { orderId: string }) {
  const [detail, setDetail] = useState<BackendOrder | null>(null);
  const [tracking, setTracking] = useState<BackendOrderTracking | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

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
    if (!tokens) return;

    try {
      const res = await fetchOrderTrack(orderId, tokens.access);
      setDetail(res.detail);
      setTracking(res.tracking);
      setLoadError("");
      if (res.detail?.feedback) {
        setFeedbackSent(true);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Order not found."
      );
    } finally {
      setIsLoading(false);
    }
  }, [orderId]);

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

    fetchOrderTrack(orderId, tokens.access)
      .then((res) => {
        if (!active) return;
        setDetail(res.detail);
        setTracking(res.tracking);
        setLoadError("");
        if (res.detail?.feedback) {
          setFeedbackSent(true);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Order not found."
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderId]);

  useEffect(() => {
    if (
      !tracking ||
      ["delivered", "picked_up", "cancelled"].includes(tracking.current_status)
    ) {
      return;
    }

    const intervalId = setInterval(() => {
      void loadTracking();
    }, 10000);

    return () => clearInterval(intervalId);
  }, [tracking, loadTracking]);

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
          payment_method:
            (detail?.payment_method as
              | "cash_on_delivery"
              | "bkash"
              | "nagad"
              | "card") || "bkash",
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
          payment_method:
            (detail?.payment_method as
              | "cash_on_delivery"
              | "bkash"
              | "nagad"
              | "card") || "cash_on_delivery",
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
      await loadTracking();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to submit feedback."
      );
    } finally {
      setIsSubmittingFeedback(false);
    }
  }

  if (isLoading) {
    return (
      <div className="card-surface p-8 text-center text-sm text-[#78716C]">
        Loading live order tracking...
      </div>
    );
  }

  if (loadError || !tracking) {
    return (
      <div className="space-y-4 max-w-lg mx-auto">
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#78716C] hover:text-[#1C1917]"
        >
          <ArrowLeft size={18} strokeWidth={2} />
          Back to Orders
        </Link>
        <div className="card-surface p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-center justify-center mx-auto">
            <AlertCircle size={22} strokeWidth={2} />
          </div>
          <h1 className="text-xl font-semibold text-[#1C1917]">
            Order not found
          </h1>
          <p className="text-sm text-[#78716C]">
            {loadError || "We could not find tracking details for this order."}
          </p>
          <Link
            href="/orders"
            className="inline-flex items-center justify-center h-11 px-5 rounded-[14px] bg-[#EA580C] text-white text-sm font-semibold"
          >
            View My Orders
          </Link>
        </div>
      </div>
    );
  }

  const isCompletedOrder =
    tracking.current_status === "delivered" ||
    tracking.current_status === "picked_up";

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
            Order #PG-{tracking.order_id}
          </h1>
          <p className="text-sm text-[#78716C] mt-1">
            {tracking.store_name} &bull;{" "}
            {detail?.order_type_display || tracking.order_type} &bull; ৳
            {tracking.payment_summary.total_amount}
          </p>
        </div>

        <div className="px-4 py-2.5 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] flex items-center gap-2 text-sm font-semibold">
          <Clock size={18} strokeWidth={2} />
          {tracking.current_status_display}
        </div>
      </motion.section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 5-step Vertical Timeline */}
        <section className="lg:col-span-6 card-surface p-5 sm:p-6 space-y-5">
          <h2 className="text-lg font-semibold text-[#1C1917]">
            Order Progress
          </h2>

          <ol className="space-y-4">
            {tracking.timeline.map((step, index) => (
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
                  {index < tracking.timeline.length - 1 && (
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
          {tracking.payment_summary.payment_status === "unpaid" &&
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

        {/* Right Column: Payment + Items + Route + Feedback */}
        <div className="lg:col-span-6 space-y-5">
          {/* Payment Summary */}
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

          {/* Ordered Items */}
          {detail?.items && detail.items.length > 0 && (
            <section className="card-surface p-5 space-y-2.5 text-sm">
              <h2 className="text-base font-semibold text-[#1C1917] pb-2 border-b border-[#F1EDE8]">
                Order Items
              </h2>
              {detail.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-[#1C1917]"
                >
                  <span>
                    {item.quantity}x {item.item_name || item.menu_item_name}
                  </span>
                  <span className="font-semibold">৳{item.subtotal}</span>
                </div>
              ))}
            </section>
          )}

          {/* Route Preview */}
          <section className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C1917]">
                Route Preview
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                <Navigation size={14} strokeWidth={2} />
                {tracking.current_status_display}
              </span>
            </div>

            <div className="rounded-[16px] bg-[#FFE8D6]/55 border border-[#F1EDE8] p-5 space-y-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#1C1917]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white">
                  <Truck size={14} strokeWidth={2} className="text-[#EA580C]" />
                  {tracking.store_name}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white">
                  <MapPin size={14} strokeWidth={2} className="text-[#16A34A]" />
                  {detail?.order_type === "pickup" ? "Self Pickup" : "Delivery"}
                </span>
              </div>

              <p className="text-xs text-[#78716C]">
                {detail?.delivery_address
                  ? `Delivering to: ${detail.delivery_address}`
                  : "Pickup at store counter when Ready."}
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
