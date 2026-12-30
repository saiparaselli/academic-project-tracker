# TrackAI — AI-Guided Academic Project Progress Tracking Platform

A complete, full-stack final-year major project built with **React.js (Vite)**, **Django REST Framework**, **JWT Authentication**, **MySQL**, **Recharts**, **Lucide React**, and a built-in **Python Rule-Driven AI Guidance Engine** (no paid external AI API key required).

---

## Architecture

```text
React.js Frontend (Vite + Axios + Recharts + Lucide React)
   └── Student | Faculty Guide | Admin Dashboards
           │
           ▼  REST APIs + JWT Bearer Auth
Django + Django REST Framework Backend
   ├── Authentication (SimpleJWT + Token Blacklist)
   ├── Role-Based Permissions & CRUD APIs
   ├── Python AI Guidance Engine (core/ai_engine.py)
   └── Analytics Aggregations
           │
           ▼  PyMySQL (Pure Python MySQL Driver)
MySQL Database (academic_tracker_db)
   └── Users | Student & Faculty Profiles | Departments | Batches
       Projects | Assignments | Milestones | Tasks | Progress Updates
       Submissions | Feedback | Notifications | AI Insight Logs
```

---

## Demo Login Credentials (Created by `seed_data`)

| Role | Email | Password |
|------|-------|----------|
| **Admin** | `admin@trackai.edu` | `Admin@123` |
| **Faculty Guide** | `faculty@trackai.edu` | `Faculty@123` |
| **Student** | `student@trackai.edu` | `Student@123` |

*(Additional faculty and student accounts are also seeded in MySQL for testing multi-project analytics.)*

---

## Quick Setup in VS Code (Windows / macOS / Linux)

### 1. Prerequisites
- **Python 3.10+**
- **Node.js 18+** & npm
- **MySQL 8.0+** (or MariaDB 10.5+ via XAMPP / MySQL Workbench)

### 2. Create the MySQL Database
Open MySQL Workbench, phpMyAdmin, or the MySQL CLI and run:

```sql
CREATE DATABASE academic_tracker_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

*(Optional dedicated user, or just use `root` with your MySQL password.)*

---

### 3. Backend Setup (Terminal 1 in VS Code)

```bash
cd academic-project-tracker/backend
python -m venv venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\venv\Scripts\Activate.ps1`
- **Windows (CMD):** `venv\Scripts\activate.bat`
- **macOS / Linux:** `source venv/bin/activate`

Install dependencies (uses `PyMySQL`, so no C++ Build Tools needed!):

```bash
pip install -r requirements.txt
```

Configure environment variables:
1. Copy `.env.example` to `.env`:
   - Windows: `copy .env.example .env`
   - macOS / Linux: `cp .env.example .env`
2. Open `.env` and update `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT` to match your MySQL setup.

Run migrations and seed demo data:

```bash
python manage.py makemigrations core
python manage.py migrate
python manage.py seed_data
python manage.py runserver
```

Backend API will run at: `http://127.0.0.1:8000/api/`
Health check: `http://127.0.0.1:8000/api/health/`

---

### 4. Frontend Setup (Terminal 2 in VS Code)

```bash
cd academic-project-tracker/frontend
npm install
```

Copy `.env.example` to `.env`:
- Windows: `copy .env.example .env`
- macOS / Linux: `cp .env.example .env`

Start the Vite development server:

```bash
npm run dev
```

Open the app in your browser at: `http://localhost:5173`

> **Tip:** `frontend/vite.config.js` includes a built-in `/api` proxy to `http://127.0.0.1:8000`, so setting `VITE_API_URL=/api` in `frontend/.env` avoids CORS issues automatically during development.

---

## Project Folder Structure

```text
academic-project-tracker/
├── README.md
├── .gitignore
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── manage.py
│   ├── config/
│   │   ├── __init__.py       # PyMySQL MySQLdb driver setup
│   │   ├── settings.py       # MySQL, DRF, SimpleJWT, CORS, Media, AI config
│   │   └── urls.py
│   └── core/
│       ├── models.py         # 14 normalized MySQL models
│       ├── serializers.py    # DRF serializers & registration
│       ├── permissions.py    # Role-based access control
│       ├── ai_engine.py      # Python rule-driven AI Guidance Engine
│       ├── views.py          # REST API views & analytics
│       ├── urls.py           # API routing
│       ├── tests.py          # Automated API tests
│       └── management/commands/seed_data.py
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── index.css         # Blue, white & purple SaaS design system
        ├── main.jsx
        ├── App.jsx           # Router & protected routes
        ├── services/api.js   # Axios JWT client & auto-refresh
        ├── context/          # AuthContext & ToastContext
        ├── components/       # Layout, UI library, ProtectedRoute
        └── pages/            # 14 complete pages across all 3 roles
```

---

## Key Features Implemented

### AI-Guided Progress Intelligence (`core/ai_engine.py`)
- Calculates **Risk Score (0–100)** and **Delay Probability (%)** using planned vs. actual progress velocity, overdue milestones, overdue tasks, log cadence, and pending report revisions.
- Predicts **Estimated Completion Date**.
- Automatically classifies every project as **On Track**, **At Risk**, or **Delayed**.
- Generates **Actionable Improvement Suggestions**, **Recommended Next Tasks**, and **Weekly Executive Summaries**.
- Persists historical snapshots in MySQL (`ai_insight_logs`).
- Ready for future LLM API integration via `AI_PROVIDER` and `EXTERNAL_AI_API_KEY` in `.env`.

### Running Automated Tests
```bash
cd backend
python manage.py test core
```
*(To test with in-memory SQLite instead of dropping a test MySQL DB: `DB_ENGINE=sqlite DB_NAME=:memory: python manage.py test core`)*
