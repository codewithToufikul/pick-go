export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "picked_up"
  | "delivered"
  | "cancelled";

export type PaymentMethod =
  | "cash_on_delivery"
  | "bkash"
  | "nagad"
  | "card";

export interface OrderItem {
  id: number;
  order: number;
  menu_item: number;
  quantity: number;
  unit_price: string;
}

export interface Order {
  id: number;
  customer: number;
  store: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  advance_amount: string;
  total_amount: string;
  delivery_address: string;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
}

export interface CustomerFeedback {
  id: number;
  order: number;
  customer: number;
  review: string;
  rating: number;
  store_status: string;
  created_at: string;
}
