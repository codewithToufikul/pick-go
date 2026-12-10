export type StoreType =
  | "restaurant"
  | "live_bakery"
  | "cafe"
  | "grocery"
  | "other";

export interface Store {
  id: number;
  owner: number;
  name: string;
  store_type: StoreType;
  address: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MenuItem {
  id: number;
  store: number;
  name: string;
  description: string;
  price: string;
  image: string | null;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}
