# Movie Booking Availability Monitor (`Movie Booking Alert System`)

A full-stack web application that monitors movie ticket booking availability on BookMyShow, tracks status history in SQLite, and sends one-time notifications via **Telegram** or **Email (SMTP)** when bookings open (or when new booking dates become available).

---

## Key Features

- **SaaS-Style React + Tailwind Dashboard**: Dark/light mode, responsive sidebar navigation, summary metric cards, search & status/city filters, and Add/Edit Movie modal.
- **Responsible Availability Monitoring**:
  - Configurable background check interval (default: **5 minutes**) using APScheduler.
  - Per-movie locking prevents overlapping checks for the same movie.
  - Safe restart recovery: persists movies, check history, notification logs, and check interval in SQLite via SQLAlchemy ORM.
  - **No anti-bot/CAPTCHA bypass**: If automated access is restricted (HTTP 403/429/503 or challenge page), the detector reports `ACCESS_BLOCKED` cleanly rather than attempting to bypass access controls.
- **Modular Detection & Adapter Layer**:
  - Statuses: `BOOKING_OPEN`, `BOOKING_CLOSED`, `NO_SHOWS_AVAILABLE`, `UNKNOWN`, `ACCESS_BLOCKED`.
  - Clean `BookingDataAdapter` interface (`BookMyShowHttpAdapter`, `OptionalPlaywrightAdapter`, and `MockFixtureAdapter` for `mock://` testing).
- **One-Time Alerts & New Date Detection**:
  - Sends Telegram / Email notifications once when status transitions into `BOOKING_OPEN`, or when newly added show dates appear.
  - Prevents duplicate notifications across repeated checks.
- **Monitoring History & Audit Logs**:
  - Chronological check history (`previous_status` → `status`, detected dates, errors) and notification delivery logs.

---

## Folder Structure

```text
c:\bookmyshow\
├── README.md
├── backend/
│   ├── app.py                     # Flask app factory & entry point
│   ├── config.py                  # Env-based configuration (secrets stay server-side)
│   ├── requirements.txt           # Python dependencies
│   ├── .env.example               # Environment variables template
│   ├── database/
│   │   ├── __init__.py
│   │   └── db.py                  # SQLAlchemy setup & init_db()
│   ├── models/
│   │   ├── __init__.py
│   │   ├── movie.py               # movies table
│   │   ├── history.py             # monitoring_history table
│   │   ├── notification.py        # notifications table
│   │   └── settings.py            # settings table
│   ├── monitoring/
│   │   ├── __init__.py
│   │   ├── adapter.py             # BookingDataAdapter + HTTP / Playwright / Mock adapters
│   │   ├── detector.py            # detect_booking_status() & BookMyShow HTML parser
│   │   ├── checker.py             # check_booking_availability(), monitor_all_movies()
│   │   └── scheduler.py           # APScheduler singleton & restart recovery
│   ├── notifications/
│   │   ├── __init__.py
│   │   ├── telegram_service.py    # send_telegram_notification()
│   │   ├── email_service.py       # send_email_notification()
│   │   └── dispatcher.py          # Duplicate-safe alert dispatcher
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── auth.py                # Optional X-API-Key guard
│   │   ├── dashboard.py           # /api/dashboard & /api/health
│   │   ├── movies.py              # /api/movies CRUD, pause/resume, manual check
│   │   ├── history.py             # /api/history & /api/notifications
│   │   └── settings.py            # /api/settings & /api/settings/test-notification
│   ├── services/
│   │   ├── __init__.py
│   │   ├── movie_service.py       # Business logic & validation
│   │   └── url_validator.py       # Domain & scheme validation
│   └── tests/
│       ├── conftest.py
│       ├── test_detector.py
│       ├── test_monitoring_and_notifications.py
│       └── test_api_and_persistence.py
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/client.js
        ├── components/
        │   ├── MovieFormModal.jsx
        │   ├── MovieTable.jsx
        │   ├── Sidebar.jsx
        │   ├── StatusBadge.jsx
        │   └── SummaryCards.jsx
        └── pages/
            ├── DashboardPage.jsx
            ├── HistoryPage.jsx
            └── SettingsPage.jsx
```

---

## Setup & Installation

### 1. Backend Setup (Python / Flask)

```powershell
cd c:\bookmyshow\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` to add your Telegram or SMTP credentials (optional for local UI/mock testing).

Run the backend server:

```powershell
python app.py
```

The API runs on `http://127.0.0.1:5000`.

### 2. Frontend Setup (React / Vite / Tailwind)

```powershell
cd c:\bookmyshow\frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:5000`.

---

## Configuring Telegram Notifications

1. Open Telegram and message **@BotFather**.
2. Send `/newbot`, choose a name and username, and copy the **Bot Token**.
3. Start a chat with your new bot (send `/start`), then find your **Chat ID** (for example by visiting `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates` after messaging your bot).
4. Add both values to `backend/.env`:
   ```env
   TELEGRAM_BOT_TOKEN=123456789:ABCdef...
   TELEGRAM_CHAT_ID=987654321
   ```
5. Restart the backend and click **Test** in **Notification Settings** on the dashboard.

---

## Configuring Email Notifications (Optional)

In `backend/.env`, configure your SMTP server (for Gmail, use an App Password):

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USERNAME=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_USE_TLS=true
EMAIL_FROM=your-email@gmail.com
EMAIL_TO=recipient@example.com
```

Then toggle **Email Notifications** on in the **Notification Settings** page.

---

## Testing & Mock Scenarios

Run the automated backend test suite:

```powershell
cd c:\bookmyshow\backend
pytest -v
```

### Using Mock URLs in the UI

Because live ticket platforms may restrict automated HTTP requests (`ACCESS_BLOCKED`), you can test the entire workflow safely using built-in fixture URLs:
- `mock://closed` — simulates `"Bookings not yet open"` (`BOOKING_CLOSED`)
- `mock://open` — simulates open booking with dates & showtimes (`BOOKING_OPEN`)
- `mock://dec8-only` — simulates tickets open only for `2026-12-08`
- `mock://no-shows` — simulates `NO_SHOWS_AVAILABLE`
- `mock://blocked` — simulates anti-bot HTTP 403 (`ACCESS_BLOCKED`)

### Connecting an Authorized Data Source Later

To plug in an official partner feed or authorized API:
1. Subclass `BookingDataAdapter` in `backend/monitoring/adapter.py`.
2. Return an `AdapterResponse` with your permitted HTML or JSON payload.
3. Update `detect_booking_status()` in `backend/monitoring/detector.py` if your API uses custom JSON fields.

---

## 24/7 Free Cloud Monitoring (GitHub Actions)

To keep monitoring running 24/7 even when your laptop is shut down (for **$0** with no credit card):

1. Create a **private** GitHub repository and push this project (`backend/.env` and `*.db` are already ignored by `.gitignore`).
2. Edit [monitor_targets.json](monitor_targets.json) with your target BookMyShow URL and optional `watch_after_date` (for example `"2026-12-09"`).
3. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `SMTP_USERNAME`: your sender Gmail address
   - `SMTP_PASSWORD`: your 16-character Gmail App Password
   - `EMAIL_FROM`: your sender Gmail address
   - `EMAIL_TO`: the email address where you want to receive alerts
4. Open the **Actions** tab, select **24/7 Movie Booking Monitor**, and click **Run workflow** once to test. From then on, [monitor.yml](.github/workflows/monitor.yml) runs automatically every ~15 minutes 24/7.
