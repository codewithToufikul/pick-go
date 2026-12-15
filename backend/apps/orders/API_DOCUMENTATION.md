# Pick&Go - Order Tracking & 50/50 Payment Workflow API Documentation

Base URL: `/api/orders/`
Authentication: JWT Bearer Token (`Authorization: Bearer <access_token>`) for all endpoints except the signed Payment Gateway Webhook.

## 1. Environment Configuration
- `PAYMENT_WEBHOOK_SECRET` must be set in `.env` or Django settings.
- **Fail-Closed Security:** No hardcoded fallback secret exists in source code. If `PAYMENT_WEBHOOK_SECRET` is missing or empty, webhook verification strictly fails closed (`401 Unauthorized`).

## 2. Endpoints & Request/Response Specifications

### A. Create Order (Customer & Rishad's MenuItem Integration)
- **URL:** `POST /api/orders/`
- **Auth:** Authenticated Customer
- **Request Body:** `{ "store": 1, "order_type": "pickup", "payment_method": "bkash", "items": [{ "menu_item_id": 1, "quantity": 2 }] }`
- **Response (`201 Created`):** Returns `order` with DB-verified `unit_price` snapshots, `total_amount`, `advance_amount` (50%), `remaining_amount`, `due_amount`, `status: "pending"`, and `payment_status: "unpaid"`.

### B. Initiate 50% Advance Payment (Customer)
- **URL:** `POST /api/orders/<order_id>/payments/initiate/`
- **Auth:** Order Customer
- **Duplicate Prevention:** Rejects duplicate `PENDING` payments for the same order and `payment_type` (`400 Bad Request`).
- **Request Body:** `{ "payment_type": "advance", "payment_method": "bkash", "gateway_name": "bkash_pg" }`
- **Response (`201 Created`):** Returns `payment` with unique `transaction_id`, `amount` (50%), `currency: "BDT"`, and `payment_status: "pending"`.

### C. Verify Payment Webhook (Gateway Callback)
- **URL:** `POST /api/orders/payments/webhook/`
- **Headers:** `X-Payment-Signature: <hmac_sha256_hex_signature>`
- **Validations:** Rejects missing/invalid signature (`401`), duplicate verified `transaction_id` (`400`), and mismatched `amount` (`400`). Marks `FAILED` status without confirming order (`200`). On `SUCCESS`, verifies advance payment, sets order `payment_status: "partial"`, and confirms order (`status: "confirmed"`).
- **Request Body:** `{ "transaction_id": "PG-ADV-12-XXXX", "order_id": 12, "amount": "500.00", "status": "SUCCESS", "gateway_name": "bkash_pg" }`
- **Response (`200 OK`):** Returns verified `payment` and updated `order`.

### D. Customer & Store Owner Order Tracking
- **URL:** `GET /api/orders/<order_id>/track/`
- **Auth:** Order Customer or Store Owner only (other users receive `404 Not Found`)
- **Response (`200 OK`):** Returns `order_id`, `store_name`, `ordered_items`, `item_quantity`, `total_amount`, `advance_payment`, `remaining_balance`, `paid_amount`, `payment_status`, `current_order_status`, `timeline`, `created_at`, and `updated_at`.

### E. Shop Owner Dashboard, Status Updates & Balance Payment
- **Owner Dashboard:** `GET /api/orders/owner/dashboard/?status=incoming|pending|confirmed|preparing|ready|completed|cancelled`
- **Update Status:** `PATCH /api/orders/<order_id>/status/` with `{ "status": "preparing" | "ready" | "picked_up" | "delivered" | "cancelled" }` (enforces advance verification before confirm, store ownership, and valid transitions).
- **Complete Remaining 50% Balance:** `POST /api/orders/<order_id>/complete-payment/` with `{ "payment_method": "cash_on_delivery" }` (sets `payment_status: "paid"`).
- **Payment History:** `GET /api/orders/<order_id>/payments/history/`
- **Customer Feedback:** `POST /api/orders/<order_id>/feedback/` with `{ "rating": 5, "review": "..." }`


## 3. Payment Gateway & COD 50% Advance Policy
- **Gateway-Independent Architecture:** Payment initiation (`/payments/initiate/`) and HMAC-SHA256 webhook verification (`/payments/webhook/`) are decoupled from specific merchant SDKs so bKash, Nagad, or SSLCommerz credentials can be plugged in via environment variables without changing order lifecycle logic.
- **COD Orders (50/50 Split Policy):** Even when a customer selects Cash on Delivery (`cash_on_delivery`) for the remaining balance, the mandatory **50% advance payment** must be initiated and verified online (via bKash/Nagad/Card or gateway webhook) before the order transitions from `pending` to `confirmed`. Once confirmed and delivered, the shop owner collects the remaining 50% cash and marks it complete via `POST /api/orders/<order_id>/complete-payment/`.
- **Tracking Response Compatibility:** `GET /api/orders/<order_id>/track/` returns standardized `current_status`, `current_status_display`, and `payment_summary` (`payment_status`, `total_amount`, `advance_amount`, `remaining_amount`, `paid_amount`, `due_amount`) directly consumed by the Next.js frontend.
