"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Star,
  Store as StoreIcon,
  Trash2,
  Utensils,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import {
  completeFinalPayment,
  createMenuItem,
  createStore,
  deleteMenuItem,
  fetchRawOrders,
  fetchRawStores,
  updateMenuItem,
  updateOrderStatus,
  updateStore,
  verifyAdvancePayment,
  type BackendOrder,
} from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";
import { userHasRole } from "@/types/user";

const STORE_TYPES = [
  { value: "restaurant", label: "Restaurant" },
  { value: "live_bakery", label: "Live Bakery" },
  { value: "cafe", label: "Cafe" },
  { value: "grocery", label: "Grocery" },
  { value: "other", label: "Other" },
];

const ORDER_FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "preparing", label: "Preparing" },
  { id: "ready", label: "Ready" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

const NEXT_STATUS_BY_CURRENT: Record<
  string,
  {
    delivery?: { status: string; label: string };
    pickup?: { status: string; label: string };
  }
> = {
  confirmed: {
    delivery: { status: "preparing", label: "Start Preparing" },
    pickup: { status: "preparing", label: "Start Preparing" },
  },
  preparing: {
    delivery: { status: "ready", label: "Mark Ready" },
    pickup: { status: "ready", label: "Mark Ready" },
  },
  ready: {
    delivery: { status: "delivered", label: "Mark Delivered" },
    pickup: { status: "picked_up", label: "Mark Picked Up" },
  },
};

interface DashboardMenuItem {
  id: number;
  name: string;
  description: string;
  price: string | number;
  is_available: boolean;
}

function DashboardContent() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"orders" | "menu" | "store">(
    "orders"
  );
  const [orderFilter, setOrderFilter] = useState<string>("all");

  const [storeId, setStoreId] = useState<number | null>(null);
  const [storeName, setStoreName] = useState("");
  const [storeType, setStoreType] = useState("restaurant");
  const [storeAddress, setStoreAddress] = useState("");
  const [storeActive, setStoreActive] = useState(true);
  const [menuItems, setMenuItems] = useState<DashboardMenuItem[]>([]);
  const [orders, setOrders] = useState<BackendOrder[]>([]);

  // Add menu item form
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemImage, setItemImage] = useState<File | null>(null);

  // Edit menu item state
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editItemName, setEditItemName] = useState("");
  const [editItemDesc, setEditItemDesc] = useState("");
  const [editItemPrice, setEditItemPrice] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingStore, setIsSavingStore] = useState(false);
  const [isAddingItem, setIsAddingItem] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    const tokens = getStoredTokens();
    if (!tokens) return;

    try {
      const [allStores, allOrders] = await Promise.all([
        fetchRawStores(),
        fetchRawOrders(tokens.access),
      ]);
      const owned = allStores.find((s) => s.owner === user.id) ?? null;
      if (owned) {
        setStoreId(owned.id);
        setStoreName(owned.name);
        setStoreType(owned.store_type);
        setStoreAddress(owned.address);
        setStoreActive(owned.is_active);
        setMenuItems(owned.menu_items ?? []);
        setOrders(allOrders.filter((o) => o.store === owned.id));
      } else {
        setStoreId(null);
        setOrders([]);
        setActiveTab("store");
      }
    } catch {
      setErrorMessage("Could not load dashboard data.");
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    const tokens = getStoredTokens();
    if (!user || !tokens) {
      Promise.resolve().then(() => {
        if (active) setIsLoading(false);
      });
      return () => {
        active = false;
      };
    }

    Promise.all([fetchRawStores(), fetchRawOrders(tokens.access)])
      .then(([allStores, allOrders]) => {
        if (!active) return;
        const owned = allStores.find((s) => s.owner === user.id) ?? null;
        if (owned) {
          setStoreId(owned.id);
          setStoreName(owned.name);
          setStoreType(owned.store_type);
          setStoreAddress(owned.address);
          setStoreActive(owned.is_active);
          setMenuItems(owned.menu_items ?? []);
          setOrders(allOrders.filter((o) => o.store === owned.id));
        } else {
          setStoreId(null);
          setOrders([]);
          setActiveTab("store");
        }
      })
      .catch(() => {
        if (active) setErrorMessage("Could not load dashboard data.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const stats = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => !["delivered", "picked_up", "cancelled"].includes(o.status)
    ).length;
    const revenue = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + Number(o.paid_amount || 0), 0);
    return {
      totalOrders: orders.length,
      activeOrders,
      menuCount: menuItems.length,
      revenue: Math.round(revenue),
    };
  }, [orders, menuItems]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === "all") return orders;
    if (orderFilter === "completed") {
      return orders.filter(
        (o) => o.status === "delivered" || o.status === "picked_up"
      );
    }
    return orders.filter((o) => o.status === orderFilter);
  }, [orders, orderFilter]);

  if (!user) return null;

  if (!userHasRole(user, "shop_owner") && !userHasRole(user, "admin")) {
    return (
      <div className="card-surface p-8 text-center space-y-3 max-w-lg mx-auto">
        <h1 className="text-xl font-semibold text-[#1C1917]">
          Shop Owner Access Only
        </h1>
        <p className="text-sm text-[#78716C]">
          Register a Shop Owner account to create a store, manage menu items,
          and process incoming orders.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center h-11 px-5 rounded-[14px] bg-[#EA580C] text-white text-sm font-semibold"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  async function handleSaveStore(e: FormEvent) {
    e.preventDefault();
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");
    setIsSavingStore(true);

    try {
      if (storeId) {
        await updateStore(
          storeId,
          {
            name: storeName.trim(),
            store_type: storeType,
            address: storeAddress.trim(),
            is_active: storeActive,
          },
          tokens.access
        );
        setStatusMessage("Store updated successfully.");
      } else {
        await createStore(
          {
            name: storeName.trim(),
            store_type: storeType,
            address: storeAddress.trim(),
            is_active: storeActive,
          },
          tokens.access
        );
        setStatusMessage("Store created successfully. You can now add menu items.");
        setActiveTab("menu");
      }
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save store."
      );
    } finally {
      setIsSavingStore(false);
    }
  }

  async function handleAddMenuItem(e: FormEvent) {
    e.preventDefault();
    if (!storeId) return;
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");
    setIsAddingItem(true);

    try {
      await createMenuItem(
        {
          store: storeId,
          name: itemName.trim(),
          description: itemDesc.trim(),
          price: itemPrice.trim(),
          is_available: true,
          imageFile: itemImage,
        },
        tokens.access
      );
      setItemName("");
      setItemDesc("");
      setItemPrice("");
      setItemImage(null);
      setStatusMessage("Menu item added.");
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to add menu item."
      );
    } finally {
      setIsAddingItem(false);
    }
  }

  function startEditItem(item: DashboardMenuItem) {
    setEditingItemId(item.id);
    setEditItemName(item.name);
    setEditItemDesc(item.description);
    setEditItemPrice(String(item.price));
  }

  async function handleSaveItemEdit(e: FormEvent, itemId: number) {
    e.preventDefault();
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");

    try {
      await updateMenuItem(
        itemId,
        {
          name: editItemName.trim(),
          description: editItemDesc.trim(),
          price: editItemPrice.trim(),
        },
        tokens.access
      );
      setEditingItemId(null);
      setStatusMessage("Menu item updated.");
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update menu item."
      );
    }
  }

  async function handleToggleAvailability(item: DashboardMenuItem) {
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");

    try {
      await updateMenuItem(
        item.id,
        { is_available: !item.is_available },
        tokens.access
      );
      setStatusMessage(
        `"${item.name}" marked as ${!item.is_available ? "Available" : "Unavailable"}.`
      );
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update item availability."
      );
    }
  }

  async function handleDeleteItem(item: DashboardMenuItem) {
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");

    try {
      await deleteMenuItem(item.id, tokens.access);
      setStatusMessage(`"${item.name}" deleted.`);
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to delete menu item."
      );
    }
  }

  async function handleVerifyAdvance(order: BackendOrder) {
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");

    try {
      const res = await verifyAdvancePayment(
        String(order.id),
        {
          paid_amount: Number(order.advance_amount),
          payment_method:
            (order.payment_method as "cash_on_delivery" | "bkash" | "nagad" | "card") ||
            "cash_on_delivery",
          transaction_id: `OWNER-ADV-${order.id}`,
        },
        tokens.access
      );
      setStatusMessage(res.message);
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to verify advance payment."
      );
    }
  }

  async function handleCompleteBalance(order: BackendOrder) {
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");

    try {
      const res = await completeFinalPayment(
        String(order.id),
        {
          payment_method:
            (order.payment_method as "cash_on_delivery" | "bkash" | "nagad" | "card") ||
            "cash_on_delivery",
          transaction_id: `OWNER-BAL-${order.id}`,
        },
        tokens.access
      );
      setStatusMessage(res.message);
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to complete balance payment."
      );
    }
  }

  async function handleAdvanceStatus(orderId: number, nextStatus: string) {
    const tokens = getStoredTokens();
    if (!tokens) return;

    setErrorMessage("");
    setStatusMessage("");

    try {
      const res = await updateOrderStatus(orderId, nextStatus, tokens.access);
      setStatusMessage(res.message);
      await loadDashboard();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to update order status."
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Shop Owner Dashboard
            </h1>
            {storeId && (
              <Link
                href={`/shop/${storeId}`}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold hover:underline"
              >
                View Shop
                <ExternalLink size={12} strokeWidth={2} />
              </Link>
            )}
          </div>
          <p className="text-sm text-[#78716C] mt-1">
            {storeId
              ? `${storeName} • Manage store, menu items, and incoming orders`
              : "Set up your store first to start adding items and receiving orders."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(
            [
              { id: "orders", label: "Orders", icon: ClipboardList },
              { id: "menu", label: "Menu", icon: Utensils },
              { id: "store", label: "Store", icon: StoreIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-semibold border transition-colors ${
                  active
                    ? "bg-[#EA580C] text-white border-[#EA580C]"
                    : "bg-white text-[#1C1917] border-[#F1EDE8]"
                }`}
              >
                <Icon size={16} strokeWidth={2} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="p-3.5 rounded-[14px] bg-[#16A34A]/10 text-[#16A34A] text-sm font-medium flex items-center gap-2"
        >
          <CheckCircle2 size={18} strokeWidth={2} />
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          aria-live="polite"
          className="p-3.5 rounded-[14px] bg-[#FFE8D6] text-[#EA580C] text-sm font-medium"
        >
          {errorMessage}
        </div>
      )}

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5">
        <div className="card-surface p-4">
          <p className="text-xs text-[#78716C]">Total Orders</p>
          <p className="text-2xl font-semibold text-[#1C1917] mt-1">
            {stats.totalOrders}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-[#78716C]">Active Orders</p>
          <p className="text-2xl font-semibold text-[#EA580C] mt-1">
            {stats.activeOrders}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-[#78716C]">Menu Items</p>
          <p className="text-2xl font-semibold text-[#1C1917] mt-1">
            {stats.menuCount}
          </p>
        </div>
        <div className="card-surface p-4">
          <p className="text-xs text-[#78716C]">Collected Revenue</p>
          <p className="text-2xl font-semibold text-[#16A34A] mt-1">
            ৳{stats.revenue}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="card-surface p-8 text-center text-sm text-[#78716C]">
          Loading dashboard...
        </div>
      ) : (
        <>
          {/* Orders Tab */}
          {activeTab === "orders" && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-[#1C1917]">
                  Incoming Orders
                </h2>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {ORDER_FILTERS.map((f) => {
                    const active = orderFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOrderFilter(f.id)}
                        className={`h-8 px-3.5 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
                          active
                            ? "bg-[#1C1917] text-white border-[#1C1917]"
                            : "bg-white text-[#78716C] border-[#F1EDE8]"
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="card-surface p-8 text-center text-sm text-[#78716C]">
                  No orders found for this filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredOrders.map((order) => {
                    const nextAction =
                      NEXT_STATUS_BY_CURRENT[order.status]?.[order.order_type];
                    const canCancel =
                      order.status === "pending" || order.status === "confirmed";

                    return (
                      <div
                        key={order.id}
                        className="card-surface p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-base text-[#1C1917]">
                                Order #PG-{order.id}
                              </p>
                              <span className="px-2.5 py-0.5 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold">
                                {order.status_display || order.status}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-[#FFFBF5] border border-[#F1EDE8] text-[#78716C] text-xs font-medium">
                                {order.payment_status_display ||
                                  order.payment_status}
                              </span>
                            </div>
                            <p className="text-xs text-[#78716C]">
                              Customer:{" "}
                              <strong className="text-[#1C1917]">
                                {order.customer_name}
                              </strong>{" "}
                              &bull; {order.order_type_display || order.order_type}
                            </p>
                            {order.delivery_address && (
                              <p className="text-xs text-[#78716C] flex items-center gap-1">
                                <MapPin size={13} strokeWidth={2} />
                                {order.delivery_address}
                              </p>
                            )}
                          </div>

                          <div className="text-right">
                            <p className="text-base font-semibold text-[#1C1917]">
                              ৳{order.total_amount}
                            </p>
                            <p className="text-xs text-[#16A34A]">
                              Paid: ৳{order.paid_amount}
                            </p>
                            {Number(order.due_amount) > 0 && (
                              <p className="text-xs text-[#EA580C]">
                                Due: ৳{order.due_amount}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Ordered Items */}
                        {order.items && order.items.length > 0 && (
                          <div className="bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] p-3 space-y-1">
                            {order.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between text-xs text-[#1C1917]"
                              >
                                <span>
                                  {item.quantity}x{" "}
                                  {item.item_name || item.menu_item_name}
                                </span>
                                <span className="font-semibold">
                                  ৳{item.subtotal}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Customer Feedback (if submitted) */}
                        {order.feedback && (
                          <div className="p-3 rounded-[14px] bg-[#16A34A]/10 text-xs text-[#1C1917] space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-[#16A34A]">
                              <Star
                                size={14}
                                strokeWidth={2}
                                className="fill-[#16A34A]"
                              />
                              Customer Rating: {order.feedback.rating}/5
                            </div>
                            {order.feedback.review && (
                              <p>{order.feedback.review}</p>
                            )}
                          </div>
                        )}

                        {/* Order Actions */}
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          {order.payment_status === "unpaid" &&
                            order.status !== "cancelled" && (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                onClick={() => void handleVerifyAdvance(order)}
                                className="h-10 px-4 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
                              >
                                Verify 50% Advance (৳{order.advance_amount})
                              </motion.button>
                            )}

                          {nextAction && (
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.97 }}
                              onClick={() =>
                                void handleAdvanceStatus(
                                  order.id,
                                  nextAction.status
                                )
                              }
                              className="h-10 px-4 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
                            >
                              {nextAction.label}
                            </motion.button>
                          )}

                          {order.payment_status === "partial" &&
                            order.status !== "cancelled" && (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.97 }}
                                onClick={() => void handleCompleteBalance(order)}
                                className="h-10 px-4 rounded-[14px] bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold"
                              >
                                Mark Balance Paid (৳{order.due_amount})
                              </motion.button>
                            )}

                          {canCancel && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleAdvanceStatus(order.id, "cancelled")
                              }
                              className="h-10 px-4 rounded-[14px] bg-white border border-[#F1EDE8] hover:border-[#EA580C] text-xs font-semibold text-[#78716C] hover:text-[#EA580C]"
                            >
                              Cancel Order
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Menu Tab */}
          {activeTab === "menu" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleAddMenuItem}
                className="lg:col-span-5 card-surface p-5 space-y-4"
              >
                <h2 className="text-lg font-semibold text-[#1C1917] flex items-center gap-2">
                  <Plus size={18} strokeWidth={2} className="text-[#EA580C]" />
                  Add Menu Item
                </h2>

                {!storeId ? (
                  <p className="text-sm text-[#78716C]">
                    Create your store in the Store tab first before adding menu
                    items.
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label
                        htmlFor="item-name"
                        className="block text-sm font-medium text-[#1C1917]"
                      >
                        Item Name
                      </label>
                      <input
                        id="item-name"
                        type="text"
                        required
                        value={itemName}
                        onChange={(e) => setItemName(e.target.value)}
                        placeholder="Classic Chicken Burger"
                        className="w-full h-11 px-3.5 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="item-price"
                        className="block text-sm font-medium text-[#1C1917]"
                      >
                        Price (৳)
                      </label>
                      <input
                        id="item-price"
                        type="number"
                        step="0.01"
                        min="1"
                        required
                        value={itemPrice}
                        onChange={(e) => setItemPrice(e.target.value)}
                        placeholder="299"
                        className="w-full h-11 px-3.5 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="item-desc"
                        className="block text-sm font-medium text-[#1C1917]"
                      >
                        Description
                      </label>
                      <textarea
                        id="item-desc"
                        rows={2}
                        value={itemDesc}
                        onChange={(e) => setItemDesc(e.target.value)}
                        placeholder="Short description..."
                        className="w-full p-3 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="item-image"
                        className="block text-sm font-medium text-[#1C1917]"
                      >
                        Item Image (optional)
                      </label>
                      <input
                        id="item-image"
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setItemImage(e.target.files?.[0] ?? null)
                        }
                        className="w-full text-xs text-[#78716C] file:mr-3 file:py-2 file:px-3.5 file:rounded-[10px] file:border-0 file:text-xs file:font-semibold file:bg-[#FFE8D6] file:text-[#EA580C]"
                      />
                    </div>

                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.97 }}
                      disabled={isAddingItem}
                      className="w-full h-11 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
                    >
                      {isAddingItem ? "Adding..." : "Add Item"}
                    </motion.button>
                  </>
                )}
              </form>

              <section className="lg:col-span-7 space-y-3">
                <h2 className="text-lg font-semibold text-[#1C1917]">
                  Current Menu ({menuItems.length})
                </h2>
                {menuItems.length === 0 ? (
                  <div className="card-surface p-8 text-center text-sm text-[#78716C]">
                    No menu items added yet.
                  </div>
                ) : (
                  menuItems.map((item) =>
                    editingItemId === item.id ? (
                      <form
                        key={item.id}
                        onSubmit={(e) => void handleSaveItemEdit(e, item.id)}
                        className="card-surface p-4 space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            required
                            value={editItemName}
                            onChange={(e) => setEditItemName(e.target.value)}
                            className="h-10 px-3 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[12px] text-sm"
                          />
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            required
                            value={editItemPrice}
                            onChange={(e) => setEditItemPrice(e.target.value)}
                            className="h-10 px-3 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[12px] text-sm"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={editItemDesc}
                          onChange={(e) => setEditItemDesc(e.target.value)}
                          className="w-full p-2.5 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[12px] text-sm"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="h-9 px-4 rounded-[12px] bg-[#EA580C] text-white text-xs font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItemId(null)}
                            className="h-9 px-4 rounded-[12px] bg-white border border-[#F1EDE8] text-xs font-semibold text-[#78716C]"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div
                        key={item.id}
                        className="card-surface p-4 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-base text-[#1C1917]">
                              {item.name}
                            </p>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                item.is_available
                                  ? "bg-[#16A34A]/10 text-[#16A34A]"
                                  : "bg-[#F1EDE8] text-[#78716C]"
                              }`}
                            >
                              {item.is_available ? "Available" : "Unavailable"}
                            </span>
                          </div>
                          <p className="text-xs text-[#78716C] mt-0.5">
                            {item.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-semibold text-sm text-[#EA580C] mr-1">
                            ৳{item.price}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleToggleAvailability(item)}
                            className="h-9 px-3 rounded-[12px] bg-[#FFFBF5] border border-[#F1EDE8] hover:border-[#EA580C] text-xs font-semibold text-[#1C1917]"
                          >
                            {item.is_available ? "Pause" : "Enable"}
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit ${item.name}`}
                            onClick={() => startEditItem(item)}
                            className="w-9 h-9 rounded-[12px] bg-white border border-[#F1EDE8] hover:border-[#EA580C] flex items-center justify-center text-[#1C1917]"
                          >
                            <Pencil size={15} strokeWidth={2} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => void handleDeleteItem(item)}
                            className="w-9 h-9 rounded-[12px] bg-white border border-[#F1EDE8] hover:border-[#EA580C] flex items-center justify-center text-[#78716C] hover:text-[#EA580C]"
                          >
                            <Trash2 size={15} strokeWidth={2} />
                          </button>
                        </div>
                      </div>
                    )
                  )
                )}
              </section>
            </div>
          )}

          {/* Store Tab */}
          {activeTab === "store" && (
            <form
              onSubmit={handleSaveStore}
              className="card-surface p-6 max-w-xl space-y-4"
            >
              <h2 className="text-lg font-semibold text-[#1C1917]">
                {storeId ? "Update Store Details" : "Create Your Store"}
              </h2>

              <div className="space-y-1.5">
                <label
                  htmlFor="store-name"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  Store Name
                </label>
                <input
                  id="store-name"
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Burger Lab"
                  className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="store-type"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  Store Type
                </label>
                <select
                  id="store-type"
                  value={storeType}
                  onChange={(e) => setStoreType(e.target.value)}
                  className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm"
                >
                  {STORE_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="store-address"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  Store Address
                </label>
                <input
                  id="store-address"
                  type="text"
                  required
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="Satmasjid Road, Dhanmondi, Dhaka"
                  className="w-full h-12 px-4 bg-[#FFFBF5] border border-[#F1EDE8] rounded-[14px] text-sm"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm font-medium text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={storeActive}
                  onChange={(e) => setStoreActive(e.target.checked)}
                  className="w-4 h-4 accent-[#EA580C]"
                />
                Store is Open &amp; Accepting Orders
              </label>

              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={isSavingStore}
                className="h-12 px-6 rounded-[14px] bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
              >
                {isSavingStore
                  ? "Saving..."
                  : storeId
                    ? "Save Store"
                    : "Create Store"}
              </motion.button>
            </form>
          )}
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell>
      <RequireAuth>
        <DashboardContent />
      </RequireAuth>
    </AppShell>
  );
}
