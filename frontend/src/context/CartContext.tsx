"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface CartItem {
  id: string;
  shopId: string;
  shopName: string;
  name: string;
  price: number;
  quantity: number;
  tintBg: string;
}

interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  discount: number;
  promoCode: string;
  deliveryFee: number;
  total: number;
  pendingSwitchItem: Omit<CartItem, "quantity"> | null;
  addItem: (item: Omit<CartItem, "quantity">) => void;
  confirmSwitchShop: () => void;
  cancelSwitchShop: () => void;
  updateQuantity: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  applyPromo: (code: string) => { ok: boolean; message: string };
  removePromo: () => void;
}

const CART_STORAGE_KEY = "pickgo_cart_v1";
const PROMO_STORAGE_KEY = "pickgo_promo_v1";

export const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [promoCode, setPromoCode] = useState("");
  const [pendingSwitchItem, setPendingSwitchItem] = useState<Omit<
    CartItem,
    "quantity"
  > | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CartItem[];
          if (Array.isArray(parsed)) setItems(parsed);
        }
        const savedPromo = localStorage.getItem(PROMO_STORAGE_KEY);
        if (savedPromo) setPromoCode(savedPromo);
      } catch {
        // Ignore malformed localStorage data.
      } finally {
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (promoCode) {
      localStorage.setItem(PROMO_STORAGE_KEY, promoCode);
    } else {
      localStorage.removeItem(PROMO_STORAGE_KEY);
    }
  }, [promoCode, hydrated]);

  const addItem = useCallback((incoming: Omit<CartItem, "quantity">) => {
    setItems((prev) => {
      if (prev.length > 0 && prev[0].shopId !== incoming.shopId) {
        setPendingSwitchItem(incoming);
        return prev;
      }
      const existing = prev.find((i) => i.id === incoming.id);
      if (existing) {
        return prev.map((i) =>
          i.id === incoming.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...incoming, quantity: 1 }];
    });
  }, []);

  const confirmSwitchShop = useCallback(() => {
    if (!pendingSwitchItem) return;
    setItems([{ ...pendingSwitchItem, quantity: 1 }]);
    setPendingSwitchItem(null);
  }, [pendingSwitchItem]);

  const cancelSwitchShop = useCallback(() => {
    setPendingSwitchItem(null);
  }, []);

  const updateQuantity = useCallback((id: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setPromoCode("");
  }, []);

  const summary = useMemo(() => {
    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const discount =
      promoCode === "PICK30" && subtotal >= 250
        ? Math.round(subtotal * 0.3)
        : 0;
    const deliveryFee = 0;
    const total = Math.max(0, subtotal - discount + deliveryFee);
    return { totalItems, subtotal, discount, deliveryFee, total };
  }, [items, promoCode]);

  const applyPromo = useCallback(
    (rawCode: string) => {
      const normalized = rawCode.trim().toUpperCase();
      if (normalized !== "PICK30") {
        return { ok: false, message: "Invalid promo code. Try PICK30." };
      }
      if (summary.subtotal < 250) {
        return {
          ok: false,
          message: "PICK30 requires a minimum order of ৳250.",
        };
      }
      setPromoCode("PICK30");
      return { ok: true, message: "PICK30 applied (30% off)!" };
    },
    [summary.subtotal]
  );

  const removePromo = useCallback(() => {
    setPromoCode("");
  }, []);

  return (
    <CartContext.Provider
      value={{
        items,
        ...summary,
        promoCode,
        pendingSwitchItem,
        addItem,
        confirmSwitchShop,
        cancelSwitchShop,
        updateQuantity,
        removeItem,
        clearCart,
        applyPromo,
        removePromo,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
