export type ShopCategory =
  | "All"
  | "Pizza"
  | "Burger"
  | "Biryani"
  | "Dessert"
  | "Drinks";

export interface StoreReview {
  id: number;
  customerName: string;
  rating: number;
  review: string;
  storeStatus: string;
  createdAt: string;
}

export interface MockShop {
  id: string;
  name: string;
  category: Exclude<ShopCategory, "All">;
  rating: number;
  reviewCount: string;
  deliveryTime: string;
  deliveryFee: number;
  fromPrice: number;
  badge: "Popular" | "Top Rated" | "Free Delivery";
  tintBg: string;
  iconName: "flame" | "utensils" | "pizza" | "coffee";
  address: string;
  isOpen: boolean;
  reviews?: StoreReview[];
}

export interface MockMenuItem {
  id: string;
  shopId: string;
  name: string;
  description: string;
  price: number;
  category: string;
  tintBg: string;
  image?: string | null;
  isAvailable: boolean;
}

export interface MockOrder {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  status:
    | "Order Placed"
    | "Confirmed"
    | "Preparing"
    | "Out for Delivery"
    | "Delivered";
  paymentMethod: "COD" | "bKash" | "Card";
  deliveryAddress: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  riderName: string;
  riderPhone: string;
  etaMinutes: number;
  createdAt: string;
  items: {
    id: string;
    name: string;
    quantity: number;
    unitPrice: number;
  }[];
}

// Mock fallback data used when backend endpoints are unavailable or return empty.
export const MOCK_SHOPS: MockShop[] = [
  {
    id: "1",
    name: "Burger Lab",
    category: "Burger",
    rating: 4.8,
    reviewCount: "2.3k",
    deliveryTime: "25-30 min",
    deliveryFee: 40,
    fromPrice: 299,
    badge: "Popular",
    tintBg: "#FFE8D6",
    iconName: "flame",
    address: "Satmasjid Road, Dhanmondi, Dhaka",
    isOpen: true,
  },
  {
    id: "2",
    name: "Kacchi Bhai",
    category: "Biryani",
    rating: 4.9,
    reviewCount: "4.1k",
    deliveryTime: "30-40 min",
    deliveryFee: 50,
    fromPrice: 349,
    badge: "Top Rated",
    tintBg: "#FEF3C7",
    iconName: "utensils",
    address: "Ring Road, Mohammadpur, Dhaka",
    isOpen: true,
  },
  {
    id: "3",
    name: "Pizza Point",
    category: "Pizza",
    rating: 4.7,
    reviewCount: "1.8k",
    deliveryTime: "20-25 min",
    deliveryFee: 0,
    fromPrice: 499,
    badge: "Free Delivery",
    tintBg: "#FCE7F3",
    iconName: "pizza",
    address: "Tajmahal Road, Mohammadpur, Dhaka",
    isOpen: true,
  },
  {
    id: "4",
    name: "Burger & Co.",
    category: "Burger",
    rating: 4.6,
    reviewCount: "980",
    deliveryTime: "25-35 min",
    deliveryFee: 40,
    fromPrice: 279,
    badge: "Popular",
    tintBg: "#E0F2FE",
    iconName: "coffee",
    address: "Lalmatia Block D, Dhaka",
    isOpen: true,
  },
];

export const MOCK_MENU_ITEMS: MockMenuItem[] = [
  {
    id: "101",
    shopId: "1",
    name: "Classic Chicken Burger",
    description: "Crispy chicken fillet, cheddar slice, house garlic mayo, brioche bun.",
    price: 299,
    category: "Burgers",
    tintBg: "#FFE8D6",
    isAvailable: true,
  },
  {
    id: "102",
    shopId: "1",
    name: "Beef Smash Burger",
    description: "Double smashed beef patty, caramelized onions, smoky house sauce.",
    price: 399,
    category: "Burgers",
    tintBg: "#FFE8D6",
    isAvailable: true,
  },
  {
    id: "103",
    shopId: "1",
    name: "French Fries",
    description: "Golden crispy skin-on fries dusted with sea salt and paprika.",
    price: 149,
    category: "Sides",
    tintBg: "#FEF3C7",
    isAvailable: true,
  },
  {
    id: "104",
    shopId: "1",
    name: "Chicken Wings",
    description: "6 pcs glazed spicy honey-garlic wings served with ranch dip.",
    price: 249,
    category: "Sides",
    tintBg: "#FFE8D6",
    isAvailable: true,
  },
  {
    id: "201",
    shopId: "2",
    name: "Basmati Kacchi (Half)",
    description: "Aromatic basmati rice, tender marinated mutton, potato, and borhani.",
    price: 349,
    category: "Biryani",
    tintBg: "#FEF3C7",
    isAvailable: true,
  },
  {
    id: "202",
    shopId: "2",
    name: "Shahi Morog Polao",
    description: "Fragrant chinigura rice with slow-cooked spiced roast chicken.",
    price: 319,
    category: "Biryani",
    tintBg: "#FEF3C7",
    isAvailable: true,
  },
  {
    id: "301",
    shopId: "3",
    name: "Pepperoni Classic 10\"",
    description: "Hand-tossed crust, San Marzano tomato sauce, mozzarella, beef pepperoni.",
    price: 499,
    category: "Pizza",
    tintBg: "#FCE7F3",
    isAvailable: true,
  },
  {
    id: "302",
    shopId: "3",
    name: "BBQ Chicken Feast 10\"",
    description: "Smoky BBQ chicken, red onions, bell peppers, and melted mozzarella.",
    price: 549,
    category: "Pizza",
    tintBg: "#FCE7F3",
    isAvailable: true,
  },
  {
    id: "401",
    shopId: "4",
    name: "Crispy Crunch Burger",
    description: "Buttermilk fried chicken, slaw, pickles, toasted sesame bun.",
    price: 279,
    category: "Burgers",
    tintBg: "#E0F2FE",
    isAvailable: true,
  },
  {
    id: "402",
    shopId: "4",
    name: "Cold Brew Iced Coffee",
    description: "Slow-steeped dark roast coffee over ice with lightly sweetened cream.",
    price: 189,
    category: "Drinks",
    tintBg: "#E0F2FE",
    isAvailable: true,
  },
];

export const MOCK_ORDERS: MockOrder[] = [
  {
    id: "PG-2481",
    orderNumber: "#PG-2481",
    shopId: "1",
    shopName: "Burger Lab",
    status: "Out for Delivery",
    paymentMethod: "COD",
    deliveryAddress: "House 14, Road 6, Mohammadpur, Dhaka",
    subtotal: 448,
    deliveryFee: 0,
    total: 448,
    riderName: "Rahim Uddin",
    riderPhone: "+880 1711-000248",
    etaMinutes: 12,
    createdAt: "Today, 6:10 PM",
    items: [
      {
        id: "101",
        name: "Classic Chicken Burger",
        quantity: 1,
        unitPrice: 299,
      },
      {
        id: "103",
        name: "French Fries",
        quantity: 1,
        unitPrice: 149,
      },
    ],
  },
];
