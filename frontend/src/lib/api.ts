import {
  MOCK_MENU_ITEMS,
  MOCK_ORDERS,
  MOCK_SHOPS,
  type MockMenuItem,
  type MockOrder,
  type MockShop,
} from "@/lib/mock-data";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

export function resolveUserAvatarUrl(user: {
  photo?: string | null;
  photo_url?: string;
} | null): string | null {
  if (!user) return null;
  if (user.photo) {
    return user.photo.startsWith("http")
      ? user.photo
      : `${API_ORIGIN}${user.photo}`;
  }
  return user.photo_url || null;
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

export async function fetchShops(): Promise<MockShop[]> {
  try {
    const data = await apiFetch<MockShop[]>("/shops/");
    return Array.isArray(data) && data.length > 0 ? data : MOCK_SHOPS;
  } catch {
    return MOCK_SHOPS;
  }
}

export async function fetchShopById(id: string): Promise<MockShop | null> {
  const shops = await fetchShops();
  return shops.find((s) => s.id === id) ?? MOCK_SHOPS[0] ?? null;
}

export async function fetchShopItems(shopId: string): Promise<MockMenuItem[]> {
  try {
    const data = await apiFetch<MockMenuItem[]>(`/shops/${shopId}/items/`);
    if (Array.isArray(data) && data.length > 0) return data;
  } catch {
    // Fall back to mock items when backend route is not yet wired.
  }
  return MOCK_MENU_ITEMS.filter((item) => item.shopId === shopId);
}

export async function fetchOrders(token?: string | null): Promise<MockOrder[]> {
  try {
    const data = await apiFetch<MockOrder[]>("/orders/", { token });
    if (Array.isArray(data) && data.length > 0) return data;
  } catch {
    // Fall back to mock orders when backend route is not yet wired.
  }
  return MOCK_ORDERS;
}

export async function fetchOrderTrack(
  id: string,
  token?: string | null
): Promise<MockOrder> {
  try {
    const data = await apiFetch<MockOrder>(`/orders/${id}/track/`, { token });
    if (data?.id) return data;
  } catch {
    // Fall back to mock order tracking when backend route is not yet wired.
  }
  return (
    MOCK_ORDERS.find((o) => o.id === id || o.orderNumber === `#${id}`) ??
    MOCK_ORDERS[0]
  );
}

export async function submitOrder(
  payload: {
    shopId: string;
    shopName: string;
    deliveryAddress: string;
    paymentMethod: "COD" | "bKash" | "Card";
    items: { id: string; name: string; quantity: number; unitPrice: number }[];
    subtotal: number;
    deliveryFee: number;
    total: number;
  },
  token?: string | null
): Promise<MockOrder> {
  try {
    const created = await apiFetch<MockOrder>("/orders/", {
      method: "POST",
      token,
      body: JSON.stringify(payload),
    });
    if (created?.id) return created;
  } catch {
    // Fall back to local mock order creation if backend route is not ready.
  }

  return {
    id: "PG-2481",
    orderNumber: "#PG-2481",
    shopId: payload.shopId,
    shopName: payload.shopName,
    status: "Out for Delivery",
    paymentMethod: payload.paymentMethod,
    deliveryAddress: payload.deliveryAddress,
    subtotal: payload.subtotal,
    deliveryFee: payload.deliveryFee,
    total: payload.total,
    riderName: "Rahim Uddin",
    riderPhone: "+880 1711-000248",
    etaMinutes: 12,
    createdAt: "Just now",
    items: payload.items,
  };
}
