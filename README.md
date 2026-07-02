# Foodi POS – Restaurant Management & Billing System

Foodi POS is a complete, production-ready, and high-performance Restaurant Point of Sale, Kitchen Display, Billing, Inventory, Customer, and Reporting platform. 

It is built using **Clean Architecture** for the FastAPI backend and a **modular MVVM-inspired architecture** for the React 19 frontend.

---

## 🚀 Tech Stack

### Frontend
- **Framework**: React 19, TypeScript, Vite
- **Styling**: Tailwind CSS (custom glassmorphic theme supporting Light/Dark modes)
- **State Management**: Zustand
- **Data Caching**: TanStack Query (React Query)
- **Routing**: React Router DOM 6
- **Animations**: Framer Motion
- **Analytics Charts**: Recharts
- **Alerts**: React Hot Toast & Lucide Icons

### Backend
- **Framework**: Python 3.12, FastAPI (Async APIs)
- **Database ORM**: SQLAlchemy 2.0
- **Securities**: JWT tokens (Access + Refresh pairs)
- **PDF Slip Engine**: ReportLab Document Flow
- **Analytics Excel Engine**: OpenPyXL

### Database
- **Engine**: MySQL 8.0 (with connection pool & pre-ping checks)
- **Fallback**: SQLite (automatically sets up local SQLite database file `foodi_pos.db` if MySQL engine is not initialized to prevent development blockages)

---

## 🗂️ Project Structure

```
/
├── backend/
│   ├── app/
│   │   ├── core/           # Config, database fallback, JWT security, logging
│   │   ├── models/         # SQLAlchemy models (Base, User, Food, etc.)
│   │   ├── repositories/   # Base and specific Repository Pattern classes
│   │   ├── schemas/        # Pydantic validation schemas
│   │   ├── services/       # Billing mathematics, Recipes deduction, NLP Speech parsing
│   │   ├── routers/        # API endpoints
│   │   └── main.py         # App setup & startup database seeding
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # Pre-styled glassmorphic UI controls (ui.tsx)
│   │   ├── features/       # Pages (Dashboard, Order Entry, KDS, Reports)
│   │   ├── services/       # Axios API client interceptors (api.ts)
│   │   ├── store/          # Zustand store models (auth, cart)
│   │   └── main.tsx        # App mount script
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml
```

---

## ⚙️ Quick Start

### Option A: Run via Docker Compose (Recommended)
1. Ensure Docker Desktop is installed and running.
2. From the root directory, run:
   ```bash
   docker-compose up --build
   ```
3. Open your browser:
   - **Frontend UI Portal**: [http://localhost:3000](http://localhost:3000)
   - **Backend API swagger docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

### Option B: Local Manual Setup (For Development)

#### 1. Backend Setup
1. Move to backend folder: `cd backend`
2. Create virtual environment & install dependencies:
   ```bash
   python -m venv venv
   source venv/bin/activate  # Or venv\Scripts\activate on Windows
   pip install -r requirements.txt
   ```
3. Run the development server:
   ```bash
   uvicorn app.main:app --reload
   ```

#### 2. Frontend Setup
1. Move to frontend folder: `cd ../frontend`
2. Install libraries:
   ```bash
   npm install
   ```
3. Run the Vite development server:
   ```bash
   npm run dev
   ```
4. Access the web portal at [http://localhost:3000](http://localhost:3000)

---

## 🔑 Demo Access Roles

Enter any 10-digit number. In developer simulation mode (default), entering the OTP code **`123456`** logs you in. 

Use these pre-seeded phone numbers to log in directly into specific staff role profiles:

| Role Profile | Mobile Phone Number | Simulated OTP Code | Allowed Navigations |
| :--- | :--- | :--- | :--- |
| **Owner** | `9876543210` | `123456` | All panels (Catalog CRUD, Settings, Analytics) |
| **Manager** | `9876543211` | `123456` | Orders, Kitchen (KDS), Inventory, Menu CRUD |
| **Cashier** | `9876543212` | `123456` | Dashboard, Orders, Settle checkout, Customers list |
| **Kitchen Staff** | `9876543214` | `123456` | KDS cooking display screen only |

---

## 💡 Key Features Implemented

1. **Auto Billing Slip Calculations**: GST rates, item-level discounts, service charges, packing fees, and rounding errors are calculated automatically.
2. **KDS Countdown Timers & Alarms**: Items in the kitchen show countdown preparation timers and alert chime sounds for new tickets.
3. **Automatic Stock Reduction**: Ingredient quantities (e.g. Rice, Chicken) are automatically reduced from inventory based on recipes when cooking starts.
4. **AI-Driven Combo Recommendations**: Cross-sells bundle suggestion deals based on active cart contents.
5. **Smart Speech-to-Order Parser**: Integrates browser Web Speech API transcription with a backend NLP parser to parse table numbers, items, quantities, and instructions from voice.
6. **Split Payments Billing**: Cashiers can split settlements between Cash, UPI, and Credit Cards.
7. **ReportLab PDF generator**: Downloads professional receipt slips in PDF format.
