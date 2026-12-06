# Pick&Go

Backend base setup with Django, Django REST Framework, PostgreSQL (via Docker), and JWT authentication.

## Project Structure

```text
PIck&GO/
├── docker-compose.yml   # PostgreSQL database only
├── .env.example
├── requirements.txt
└── backend/
    ├── manage.py
    ├── config/          # Django settings, URLs, WSGI/ASGI
    └── apps/
        ├── users/       # Custom User (Customer & Shop Owner)
        ├── stores/      # Store & MenuItem
        └── orders/      # Order, OrderItem & CustomerFeedback
```

## Quick Start

1. **Start PostgreSQL with Docker:**
   ```bash
   docker compose up -d
   ```

2. **Activate virtual environment & install dependencies (if not already done):**
   ```bash
   source .venv/bin/activate
   pip install -r requirements.txt
   ```

3. **Run migrations & start Django server:**
   ```bash
   cd backend
   python manage.py migrate
   python manage.py createsuperuser
   python manage.py runserver
   ```

4. **Test endpoints:**
   - Health check: `GET http://127.0.0.1:8000/api/health/`
   - Obtain JWT: `POST http://127.0.0.1:8000/api/auth/token/`
   - Refresh JWT: `POST http://127.0.0.1:8000/api/auth/token/refresh/`
   - Verify JWT: `POST http://127.0.0.1:8000/api/auth/token/verify/`
