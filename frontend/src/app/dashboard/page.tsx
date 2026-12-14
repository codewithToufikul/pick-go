"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  ClipboardList,
  Plus,
  Store as StoreIcon,
  Utensils,
} from "lucide-react";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import {
  createMenuItem,
  createStore,
  fetchRawOrders,
  fetchRawStores,
  updateOrderStatus,
  updateStore,
  type BackendOrder,
} from "@/lib/api";
import { getStoredTokens } from "@/lib/auth";

const STORE_TYPES = [
  { value: "restaurant", label: "Restaurant" },
  { value: "live_bakery", label: "Live Bakery" },
  { value: "cafe", label: "Cafe" },
  { value: "grocery", label: "Grocery" },
  { value: "other", label: "Other" },
];

const NEXT_STATUS_BY_CURRENT: Record<
  string,
  { delivery?: { status: string; label: string }; pickup?: { status: string; label: string } }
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

function DashboardContent() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"orders" | "menu" | "store">("orders");

  const [storeId, setStoreId] = useState<number | null>(null);
  const [storeName, setStoreName] = useState("");
  const [storeType, setStoreType] = useState("restaurant");
  const [storeAddress, setStoreAddress] = useState("");
  const [menuItems, setMenuItems] = useState<
    { id: number; name: string; description: string; price: string | number; is_available: boolean }[]
  >([]);
  const [orders, setOrders] = useState<BackendOrder[]>([]);

  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemPrice, setItemPrice] = useState("");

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
        setMenuItems(owned.menu_items ?? []);
        setOrders(allOrders.filter((o) => o.store === owned.id));
      } else {
        setStoreId(null);
        setOrders([]);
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
          setMenuItems(owned.menu_items ?? []);
          setOrders(allOrders.filter((o) => o.store === owned.id));
        } else {
          setStoreId(null);
          setOrders([]);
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
    return {
      totalOrders: orders.length,
      activeOrders,
      menuCount: menuItems.length,
    };
  }, [orders, menuItems]);

  if (!user) return null;

  if (user.role !== "shop_owner" && user.role !== "admin") {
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
            is_active: true,
          },
          tokens.access
        );
        setStatusMessage("Store created successfully.");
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
        },
        tokens.access
      );
      setItemName("");
      setItemDesc("");
      setItemPrice("");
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
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#1C1917]">
            Shop Owner Dashboard
          </h1>
          <p className="text-sm text-[#78716C] mt-1">
            {storeId ? storeName : "Set up your store to start receiving orders."}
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
      <div className="grid grid-cols-3 gap-3 sm:gap-5">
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
          <p className="text-2xl font-semibold text-[#16A34A] mt-1">
            {stats.menuCount}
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
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[#1C1917]">
                Incoming Orders
              </h2>
              {orders.length === 0 ? (
                <div className="card-surface p-8 text-center text-sm text-[#78716C]">
                  No incoming orders yet.
                </div>
              ) : (
                orders.map((order) => {
                  const nextAction =
                    NEXT_STATUS_BY_CURRENT[order.status]?.[order.order_type];
                  return (
                    <div
                      key={order.id}
                      className="card-surface p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-semibold text-base text-[#1C1917]">
                          Order #PG-{order.id} &bull; {order.customer_name}
                        </p>
                        <p className="text-xs text-[#78716C]">
                          {order.order_type_display} &bull;{" "}
                          {order.payment_status_display} &bull; ৳
                          {order.total_amount}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full bg-[#FFE8D6] text-[#EA580C] text-xs font-semibold">
                          {order.status_display || order.status}
                        </span>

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
                      </div>
                    </div>
                  );
                })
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
                  menuItems.map((item) => (
                    <div
                      key={item.id}
                      className="card-surface p-4 flex items-center justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold text-base text-[#1C1917]">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#78716C] mt-0.5">
                          {item.description}
                        </p>
                      </div>
                      <span className="font-semibold text-sm text-[#EA580C] shrink-0">
                        ৳{item.price}
                      </span>
                    </div>
                  ))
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
