# Pick&Go

A lightweight store ordering and order-tracking platform where **customers** can browse stores and menus, place orders, track order status, and leave feedback, while **shop owners** manage their stores, menu items, and incoming orders.

## Tech Stack

- **Backend:** Python, Django 5, Django REST Framework (DRF)
- **Authentication:** JWT (`djangorestframework-simplejwt`)
- **Database:** PostgreSQL 16 (via Docker)
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Lucide React, Framer Motion

## Core Features & Domain Models

- **Users (`apps.users`)**
  - Roles: `customer` and `shop_owner`
  - Profile fields: `phone`, `address`, `photo` / `photo_url`
- **Stores & Menu (`apps.stores`)**
  - `Store`: owned by a `shop_owner` (`restaurant`, `live_bakery`, `cafe`, `grocery`, `other`)
  - `MenuItem`: items belonging to a store with price and availability
- **Orders & Tracking (`apps.orders`)**
  - `Order`: tracks `status` (`pending` → `confirmed` → `preparing` → `ready` → `picked_up` → `delivered` / `cancelled`), `payment_method`, `advance_amount`, and `total_amount`
  - `OrderItem`: individual menu items and quantities per order
  - `CustomerFeedback`: customer review, rating (1–5), and store status linked to an order

## Project Structure

```text
PIck&GO/
├── docker-compose.yml        # PostgreSQL container (DB only)
├── .env.example              # Environment template
├── requirements.txt          # Python dependencies
├── README.md
├── backend/
│   ├── manage.py
│   ├── pyrightconfig.json    # IDE import root config
│   ├── config/               # Django settings, URLs, WSGI/ASGI
│   └── apps/
│       ├── users/            # Custom User model & JWT auth
│       ├── stores/           # Store & MenuItem models
│       └── orders/           # Order, OrderItem & CustomerFeedback models
└── frontend/
    └── src/
        ├── app/              # Next.js App Router pages (Home, Shop, Cart, Checkout, Orders, Auth)
        ├── components/       # Layout, Shop, Cart, Orders, Auth & flat illustrations
        ├── context/          # AuthContext & CartContext
        ├── hooks/            # useAuth & useCart
        ├── lib/              # API client, JWT helpers & mock data fallback
        └── types/            # TypeScript domain types
```

---

## Local Machine Setup (For Team Members)

### Prerequisites

- **Git**
- **Python 3.11+** (tested with Python 3.15)
- **Node.js 20+** & **npm** (for Next.js frontend)
- **Docker Desktop** (for PostgreSQL)

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd PIck&GO
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (update values if needed):

```bash
cp .env.example .env
```

### 3. Start PostgreSQL with Docker

Make sure Docker Desktop is running, then start the database container:

```bash
docker compose up -d
```

Check that the database is healthy:

```bash
docker compose ps
```

### 4. Set Up Python Virtual Environment

```bash
python3 -m venv .venv
source .venv/bin/activate        # macOS / Linux
# .venv\Scripts\activate         # Windows (PowerShell/CMD)

pip install -r requirements.txt
```

### 5. Run Migrations & Create Superuser

```bash
cd backend
python manage.py migrate
python manage.py createsuperuser
```

### 6. Start the Development Server

```bash
python manage.py runserver
```

The API will be available at `http://127.0.0.1:8000/`.

---

## Frontend Local Setup (`frontend/`)

1. Open a new terminal in the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create `.env.local` and point it to the local Django API:
   ```bash
   echo "NEXT_PUBLIC_API_URL=http://localhost:8000/api" > .env.local
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```

The frontend will be available at `http://localhost:3000/`.

---

## Available Base Endpoints

| Endpoint | Method | Description |
| --- | --- | --- |
| `/api/health/` | `GET` | API health check |
| `/admin/` | `GET` | Django admin panel |
| `/api/auth/token/` | `POST` | Obtain JWT access & refresh tokens |
| `/api/auth/token/refresh/` | `POST` | Refresh JWT access token |
| `/api/auth/token/verify/` | `POST` | Verify JWT token |

---

## Team Workflow Notes

- **Never commit** `.env`, `.venv/`, or local media/database files (already ignored in `.gitignore`).
- Create a feature branch before working on new tasks:
  ```bash
  git checkout -b feat/<your-feature>
  ```
- Before committing, verify Django has no config or model issues:
  ```bash
  python backend/manage.py check
  ```
