# Pick&Go — Order Tracking & 50/50 Payment Workflow API Documentation

## Base URL
`http://127.0.0.1:8000/api/orders/`

## Authentication
All endpoints (except Gateway Webhook) require JWT Bearer Authentication:
`Authorization: Bearer <access_token>`

## Endpoints
1. `POST /api/orders/` - Place order (snapshots MenuItem price/name, calculates 50% advance & 50% balance).
2. `POST /api/orders/<id>/payments/initiate/` - Initiate PENDING payment (`advance` or `balance`), returns `transaction_id`.
3. `POST /api/orders/payments/webhook/` - Gateway callback with `X-Payment-Signature` (HMAC-SHA256). Verifies advance -> auto-confirms order. Rejects invalid signatures & duplicates.
4. `PATCH /api/orders/<id>/status/` - Store owner sequential status update (`pending -> confirmed -> preparing -> ready -> picked_up/delivered`).
5. `POST /api/orders/<id>/complete-payment/` - Store owner records remaining 50% balance at pickup/delivery -> `paid`.
6. `GET /api/orders/<id>/track/` - Customer order tracking (items, quantities, 50/50 payment summary, timeline, timestamps).
7. `GET /api/orders/<id>/payments/history/` - Payment attempt history (`pending`, `verified`, `failed`).
8. `GET /api/orders/owner/dashboard/?status=incoming` - Store owner order management & counts.
9. `POST /api/orders/<id>/feedback/` - Customer review after pickup/delivery.
