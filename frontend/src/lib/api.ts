import {
  MOCK_MENU_ITEMS,
  MOCK_SHOPS,
  type MockMenuItem,
  type MockOrder,
  type MockShop,
  type ShopCategory,
} from "@/lib/mock-data";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

export function resolveUserAvatarUrl(
  user: {
    photo?: string | null;
    photo_url?: string;
  } | null
): string | null {
  if (!user) return null;
  if (user.photo) {
    return user.photo.startsWith("http")
      ? user.photo
      : `${API_ORIGIN}${user.photo}`;
  }
  return user.photo_url || null;
}

export interface ApiRequestOptions extends RequestInit {
  token?: string | null;
}

export async function apiFetch<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { token, headers, ...rest } = options;

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const message =
      errorBody.detail ||
      errorBody.non_field_errors?.[0] ||
      Object.values(errorBody).flat()[0] ||
      `Request failed with status ${response.status}`;
    throw new Error(String(message));
  }

  return response.json() as Promise<T>;
}

export async function apiFormFetch<T>(
  endpoint: string,
  formData: FormData,
  token?: string | null,
  method: "POST" | "PATCH" | "PUT" = "PATCH"
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const message =
      errorBody.detail ||
      errorBody.non_field_errors?.[0] ||
      Object.values(errorBody).flat()[0] ||
      `Request failed with status ${response.status}`;
    throw new Error(String(message));
  }

  return response.json() as Promise<T>;
}

interface BackendMenuItem {
  id: number;
  store: number;
  store_name?: string;
  name: string;
  description: string;
  price: string | number;
  image: string | null;
  is_available: boolean;
}

interface BackendStore {
  id: number;
  owner: number;
  owner_username?: string;
  name: string;
  store_type: string;
  address: string;
  is_active: boolean;
  average_rating?: number;
  review_count?: number;
  reviews?: {
    id: number;
    customer_name: string;
    rating: number;
    review: string;
    store_status: string;
    created_at: string;
  }[];
  menu_items?: BackendMenuItem[];
}

export interface BackendOrder {
  id: number;
  customer: number;
  customer_name?: string;
  store: number;
  store_name: string;
  order_type: "pickup" | "delivery";
  order_type_display?: string;
  status: string;
  status_display?: string;
  payment_status: "unpaid" | "partial" | "paid";
  payment_status_display?: string;
  payment_method: string;
  total_amount: string | number;
  advance_amount: string | number;
  remaining_amount: string | number;
  paid_amount: string | number;
  due_amount: string | number;
  delivery_address: string;
  items?: {
    id: number;
    menu_item_id: number;
    menu_item_name: string;
    item_name: string;
    quantity: number;
    unit_price: string | number;
    subtotal: string | number;
  }[];
  feedback?: {
    id: number;
    rating: number;
    review: string;
    store_status: string;
    created_at: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface BackendOrderTracking {
  order_id: number;
  store_name: string;
  order_type: "pickup" | "delivery";
  current_status: string;
  current_status_display: string;
  is_cancelled: boolean;
  payment_summary: {
    payment_status: "unpaid" | "partial" | "paid";
    payment_status_display: string;
    total_amount: string | number;
    advance_amount: string | number;
    remaining_amount: string | number;
    paid_amount: string | number;
    due_amount: string | number;
  };
  timeline: {
    status: string;
    label: string;
    completed: boolean;
    current: boolean;
  }[];
  updated_at: string;
}

const TINT_PALETTE = ["#FFE8D6", "#FEF3C7", "#FCE7F3", "#E0F2FE"];
const ICON_ROTATION: MockShop["iconName"][] = [
  "flame",
  "utensils",
  "pizza",
  "coffee",
];

function mapStoreCategory(storeType: string): Exclude<ShopCategory, "All"> {
  switch (storeType) {
    case "live_bakery":
      return "Dessert";
    case "cafe":
      return "Drinks";
    case "restaurant":
      return "Burger";
    default:
      return "Biryani";
  }
}

function mapBackendStore(store: BackendStore, index = 0): MockShop {
  const prices = (store.menu_items ?? [])
    .map((m) => Number(m.price))
    .filter((p) => Number.isFinite(p) && p > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 199;

  return {
    id: String(store.id),
    name: store.name,
    category: mapStoreCategory(store.store_type),
    rating: store.average_rating ?? 4.8,
    reviewCount: store.review_count ? String(store.review_count) : "New",
    deliveryTime: "25-30 min",
    deliveryFee: 0,
    fromPrice: Math.round(minPrice),
    badge: index % 3 === 2 ? "Free Delivery" : index % 2 === 1 ? "Top Rated" : "Popular",
    tintBg: TINT_PALETTE[index % TINT_PALETTE.length],
    iconName: ICON_ROTATION[index % ICON_ROTATION.length],
    address: store.address,
    isOpen: store.is_active,
    reviews: (store.reviews ?? []).map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      rating: r.rating,
      review: r.review,
      storeStatus: r.store_status,
      createdAt: r.created_at,
    })),
  };
}

function mapBackendMenuItem(item: BackendMenuItem, index = 0): MockMenuItem {
  const imageUrl = item.image
    ? item.image.startsWith("http")
      ? item.image
      : `${API_ORIGIN}${item.image}`
    : null;
  return {
    id: String(item.id),
    shopId: String(item.store),
    name: item.name,
    description: item.description || "Freshly prepared for Pick&Go.",
    price: Math.round(Number(item.price)),
    category: "Menu",
    tintBg: TINT_PALETTE[index % TINT_PALETTE.length],
    image: imageUrl,
    isAvailable: item.is_available,
  };
}

function mapBackendStatus(status: string): MockOrder["status"] {
  switch (status) {
    case "pending":
      return "Order Placed";
    case "confirmed":
      return "Confirmed";
    case "preparing":
      return "Preparing";
    case "ready":
    case "picked_up":
      return "Out for Delivery";
    case "delivered":
      return "Delivered";
    default:
      return "Order Placed";
  }
}

function mapBackendPayment(method: string): MockOrder["paymentMethod"] {
  if (method === "bkash") return "bKash";
  if (method === "card") return "Card";
  return "COD";
}

function mapBackendOrder(order: BackendOrder): MockOrder {
  const total = Math.round(Number(order.total_amount));
  return {
    id: String(order.id),
    orderNumber: `#PG-${order.id}`,
    shopId: String(order.store),
    shopName: order.store_name,
    status: mapBackendStatus(order.status),
    paymentMethod: mapBackendPayment(order.payment_method),
    deliveryAddress: order.delivery_address || "Mohammadpur, Dhaka",
    subtotal: total,
    deliveryFee: 0,
    total,
    riderName: "Rahim Uddin",
    riderPhone: "+880 1711-000248",
    etaMinutes: 12,
    createdAt: new Date(order.created_at).toLocaleString(),
    items: (order.items ?? []).map((item) => ({
      id: String(item.menu_item_id || item.id),
      name: item.item_name || item.menu_item_name,
      quantity: item.quantity,
      unitPrice: Math.round(Number(item.unit_price)),
    })),
  };
}

export async function fetchShops(): Promise<MockShop[]> {
  try {
    const data = await apiFetch<BackendStore[]>("/stores/");
    if (Array.isArray(data) && data.length > 0) {
      return data.map((s, idx) => mapBackendStore(s, idx));
    }
  } catch {
    // Fall back to mock shops if backend is unreachable.
  }
  return MOCK_SHOPS;
}

export async function fetchShopById(id: string): Promise<MockShop | null> {
  try {
    const store = await apiFetch<BackendStore>(`/stores/${id}/`);
    if (store?.id) return mapBackendStore(store, Number(store.id) % 4);
  } catch {
    // Fall back to mock shops.
  }
  return MOCK_SHOPS.find((s) => s.id === id) ?? MOCK_SHOPS[0] ?? null;
}

export async function fetchShopItems(shopId: string): Promise<MockMenuItem[]> {
  try {
    const data = await apiFetch<BackendMenuItem[]>(`/stores/${shopId}/menu/`);
    if (Array.isArray(data) && data.length > 0) {
      return data.map((item, idx) => mapBackendMenuItem(item, idx));
    }
  } catch {
    // Fall back to mock items if store has no backend items yet.
  }
  return MOCK_MENU_ITEMS.filter((item) => item.shopId === shopId);
}

export async function fetchOrders(token?: string | null): Promise<BackendOrder[]> {
  return apiFetch<BackendOrder[]>("/orders/", { token });
}

export async function fetchOrderDetail(
  id: string,
  token?: string | null
): Promise<BackendOrder | null> {
  try {
    return await apiFetch<BackendOrder>(`/orders/${id}/`, { token });
  } catch {
    return null;
  }
}

export async function fetchOrderTrack(
  id: string,
  token?: string | null
): Promise<{ detail: BackendOrder | null; tracking: BackendOrderTracking }> {
  const [tracking, detail] = await Promise.all([
    apiFetch<BackendOrderTracking>(`/orders/${id}/track/`, { token }),
    fetchOrderDetail(id, token),
  ]);
  return { detail, tracking };
}

export async function submitOrder(
  payload: {
    shopId: string;
    shopName: string;
    deliveryAddress: string;
    paymentMethod: "COD" | "bKash" | "Card";
    orderType?: "delivery" | "pickup";
    items: { id: string; name: string; quantity: number; unitPrice: number }[];
    subtotal: number;
    deliveryFee: number;
    total: number;
  },
  token?: string | null
): Promise<MockOrder> {
  const backendPaymentMethod =
    payload.paymentMethod === "bKash"
      ? "bkash"
      : payload.paymentMethod === "Card"
        ? "card"
        : "cash_on_delivery";

  const response = await apiFetch<{ message: string; order: BackendOrder }>(
    "/orders/",
    {
      method: "POST",
      token,
      body: JSON.stringify({
        store: Number(payload.shopId),
        order_type: payload.orderType ?? "delivery",
        payment_method: backendPaymentMethod,
        delivery_address: payload.deliveryAddress,
        items: payload.items.map((i) => ({
          menu_item_id: Number(i.id),
          quantity: i.quantity,
        })),
      }),
    }
  );

  return mapBackendOrder(response.order);
}

export async function verifyAdvancePayment(
  orderId: string,
  payload: {
    paid_amount?: number;
    payment_method: "cash_on_delivery" | "bkash" | "nagad" | "card";
    transaction_id?: string;
  },
  token?: string | null
): Promise<{ message: string; order?: BackendOrder }> {
  const gatewayName =
    payload.payment_method === "bkash"
      ? "bkash_pg"
      : payload.payment_method === "nagad"
        ? "nagad_pg"
        : payload.payment_method === "card"
          ? "sslcommerz_card"
          : "cod_advance_pg";

  const initRes = await apiFetch<{
    message: string;
    payment: {
      transaction_id: string;
      amount: string;
      test_webhook_simulation?: {
        header: { "X-Payment-Signature": string };
        payload: Record<string, unknown>;
      };
    };
  }>(`/orders/${orderId}/payments/initiate/`, {
    method: "POST",
    token,
    body: JSON.stringify({
      payment_type: "advance",
      payment_method: payload.payment_method,
      gateway_name: gatewayName,
    }),
  });

  if (initRes.payment?.test_webhook_simulation) {
    const sim = initRes.payment.test_webhook_simulation;
    return apiFetch<{ message: string; order?: BackendOrder }>(
      "/orders/payments/webhook/",
      {
        method: "POST",
        headers: {
          "X-Payment-Signature": sim.header["X-Payment-Signature"],
        },
        body: JSON.stringify(sim.payload),
      }
    );
  }

  return {
    message: `${initRes.message} (TXN: ${initRes.payment.transaction_id})`,
  };
}

export async function submitOrderFeedback(
  orderId: string,
  payload: {
    rating: number;
    review: string;
    store_status?: string;
  },
  token?: string | null
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/orders/${orderId}/feedback/`, {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

export async function completeFinalPayment(
  orderId: string,
  payload: {
    payment_method: "cash_on_delivery" | "bkash" | "nagad" | "card";
    transaction_id?: string;
  },
  token?: string | null
): Promise<{ message: string; order: BackendOrder }> {
  return apiFetch<{ message: string; order: BackendOrder }>(
    `/orders/${orderId}/complete-payment/`,
    {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    }
  );
}

export async function fetchRawStores(): Promise<BackendStore[]> {
  return apiFetch<BackendStore[]>("/stores/");
}

export async function createStore(
  payload: {
    name: string;
    store_type: string;
    address: string;
    is_active?: boolean;
  },
  token?: string | null
): Promise<BackendStore> {
  return apiFetch<BackendStore>("/stores/", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });
}

export async function updateStore(
  storeId: number,
  payload: Partial<{
    name: string;
    store_type: string;
    address: string;
    is_active: boolean;
  }>,
  token?: string | null
): Promise<BackendStore> {
  return apiFetch<BackendStore>(`/stores/${storeId}/`, {
    method: "PATCH",
    token,
    body: JSON.stringify(payload),
  });
}

export async function createMenuItem(
  payload: {
    store: number;
    name: string;
    description: string;
    price: string | number;
    is_available?: boolean;
    imageFile?: File | null;
  },
  token?: string | null
): Promise<BackendMenuItem> {
  if (payload.imageFile) {
    const formData = new FormData();
    formData.append("store", String(payload.store));
    formData.append("name", payload.name);
    formData.append("description", payload.description);
    formData.append("price", String(payload.price));
    formData.append("is_available", String(payload.is_available ?? true));
    formData.append("image", payload.imageFile);
    return apiFormFetch<BackendMenuItem>(
      "/stores/menu-items/",
      formData,
      token,
      "POST"
    );
  }
  return apiFetch<BackendMenuItem>("/stores/menu-items/", {
    method: "POST",
    token,
    body: JSON.stringify({
      store: payload.store,
      name: payload.name,
      description: payload.description,
      price: payload.price,
      is_available: payload.is_available,
    }),
  });
}

export async function updateMenuItem(
  itemId: number,
  payload: Partial<{
    name: string;
    description: string;
    price: string | number;
    is_available: boolean;
  }>,
  token?: string | null
): Promise<BackendMenuItem> {
  return apiFetch<BackendMenuItem>(`/stores/menu-items/${itemId}/`, {
    method: "PATCH",
    token,
    body: JSON.stringify(payload),
  });
}

export async function deleteMenuItem(
  itemId: number,
  token?: string | null
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/stores/menu-items/${itemId}/`, {
    method: "DELETE",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Failed to delete item (${response.status})`);
  }
}

export async function fetchRawOrders(
  token?: string | null
): Promise<BackendOrder[]> {
  return apiFetch<BackendOrder[]>("/orders/", { token });
}

export async function updateOrderStatus(
  orderId: number,
  newStatus: string,
  token?: string | null
): Promise<{ message: string; order: BackendOrder }> {
  return apiFetch<{ message: string; order: BackendOrder }>(
    `/orders/${orderId}/status/`,
    {
      method: "PATCH",
      token,
      body: JSON.stringify({ status: newStatus }),
    }
  );
}
