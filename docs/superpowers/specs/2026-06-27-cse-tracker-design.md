# CSE Foreign Flow Tracker — Design Spec

**Date:** 2026-06-27
**Project:** tide-tracker
**Scope:** Phase 1 — image upload, extraction, storage, and dashboard UI

---

## Overview

A personal tool for tracking daily foreign buy and sell activity on the Colombo Stock Exchange (CSE). A stock broker shares a structured image each day containing date, foreign buys table, and foreign sells table. The user uploads the image; a vision model extracts the data; it is stored in a local SQLite database. A React dashboard surfaces daily views and per-stock trend charts.

The Telegram-triggered ingestion is a planned future extension and is out of scope for this phase.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.11+, FastAPI |
| Database | SQLite via SQLAlchemy (sync) |
| Vision | Ollama cloud API (model: minimax-m3 or compatible multimodal) |
| Frontend | Vite + React + TypeScript |
| UI Library | shadcn/ui (Radix primitives + Tailwind CSS) |
| Dev proxy | Vite proxy `/api` → `localhost:8000` |

No authentication. Single-user personal tool.

---

## Project Structure

```
tide-tracker/
├── backend/
│   ├── main.py               # FastAPI app, CORS config, router registration
│   ├── routers/
│   │   ├── upload.py         # POST /api/upload (extract only), POST /api/upload/confirm (save)
│   │   └── data.py           # GET /api/days, /api/day/{date}, /api/stocks, /api/stock/{code}
│   ├── services/
│   │   ├── vision.py         # Ollama cloud API call — base64 image → raw JSON string
│   │   └── extractor.py      # Prompt construction, response parsing, Pydantic validation
│   ├── db/
│   │   ├── database.py       # SQLite engine + session factory
│   │   └── models.py         # SQLAlchemy ORM models
│   └── schemas.py            # Pydantic schemas for API request/response
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/           # shadcn auto-generated components
│   │   │   ├── atoms/        # Thin wrappers/extensions of shadcn primitives
│   │   │   ├── molecules/    # Composed atoms (form fields, rows, combos)
│   │   │   ├── organisms/    # Feature sections (tables, charts, upload panel)
│   │   │   └── templates/    # Page layout shells
│   │   ├── pages/            # Dashboard.tsx, Stock.tsx
│   │   ├── api/              # Typed fetch wrappers for all backend endpoints
│   │   └── lib/              # shadcn utils (cn helper, etc.)
│   ├── vite.config.ts
│   └── tailwind.config.ts
├── tide-tracker.db           # SQLite file — gitignored
└── docs/
    └── superpowers/specs/
        └── 2026-06-27-cse-tracker-design.md
```

---

## Database Schema

### `trading_days`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT |
| `date` | DATE | NOT NULL, UNIQUE |
| `uploaded_at` | DATETIME | NOT NULL, DEFAULT now() |

One record per trading date. The UNIQUE constraint on `date` prevents duplicate uploads.

### `transactions`

| Column | Type | Constraints |
|---|---|---|
| `id` | INTEGER | PRIMARY KEY AUTOINCREMENT |
| `trading_day_id` | INTEGER | NOT NULL, FK → `trading_days.id` |
| `type` | TEXT | NOT NULL, `'BUY'` or `'SELL'` |
| `code` | TEXT | NOT NULL |
| `company` | TEXT | NOT NULL |
| `closing_price` | REAL | NOT NULL |
| `value_lkr` | REAL | NOT NULL |

**Key query — net position per stock per day:**
```sql
SELECT code, company,
  SUM(CASE WHEN type='BUY' THEN value_lkr ELSE 0 END) -
  SUM(CASE WHEN type='SELL' THEN value_lkr ELSE 0 END) AS net_position
FROM transactions
WHERE trading_day_id = :day_id
GROUP BY code, company
ORDER BY net_position DESC;
```

---

## Image Extraction Pipeline

### Flow

Two-step process: extract first (no DB write), then save on explicit confirm.

```
Step 1 — Extract
User uploads image (PNG/JPG)
        ↓
POST /api/upload (multipart/form-data)
        ↓
vision.py → extractor.py
  - Base64-encode image, call Ollama cloud API
  - Parse + validate response with Pydantic
  - Return ExtractionPreview (date, buys[], sells[]) — no DB write yet
        ↓
Frontend UploadPanel
  - Shows extraction preview (two tables)
  - If parse failed: shows error + raw model output, stops here
  - If success: shows "Confirm & Save" button

Step 2 — Save
User clicks "Confirm & Save"
        ↓
POST /api/upload/confirm (body: ExtractionPreview JSON)
        ↓
upload.py (router)
  - Checks for duplicate date → 409 if exists
  - Inserts trading_day row
  - Bulk-inserts transactions rows
  - Returns { saved: true, date }
        ↓
Frontend — shows success toast, closes Sheet
```

### Ollama Prompt

```
You are a data extraction assistant. Extract structured data from this stock exchange image.

Return ONLY valid JSON in this exact format, no markdown, no explanation:
{
  "date": "YYYY-MM-DD",
  "buys": [
    {"code": "...", "company": "...", "closing_price": 0.00, "value_lkr": 0.00}
  ],
  "sells": [
    {"code": "...", "company": "...", "closing_price": 0.00, "value_lkr": 0.00}
  ]
}

The image contains a date at the top and two tables: Foreign Buys and Foreign Sells.
Each table has columns: Code, Company, Closing Price, Value (LKR).
Extract all rows from both tables exactly as shown.
```

### Error Handling

| Scenario | HTTP Status | Response |
|---|---|---|
| Ollama returns malformed JSON | 422 | `{ error: "parse_failed", raw: "<model output>" }` |
| Date already in database | 409 | `{ error: "duplicate_date", existing_date: "YYYY-MM-DD" }` |
| Ollama API unreachable | 503 | `{ error: "vision_unavailable" }` |
| Image file unreadable | 400 | `{ error: "invalid_image" }` |

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/upload` | Upload image, call Ollama, return extraction preview (no DB write) |
| `POST` | `/api/upload/confirm` | Save a previously extracted preview to DB |
| `GET` | `/api/days` | List all uploaded trading dates (for date picker) |
| `GET` | `/api/day/{date}` | Get buys + sells + net positions for a specific date |
| `GET` | `/api/stocks` | List all distinct stock codes + company names |
| `GET` | `/api/stock/{code}` | Time series: buy value, sell value, net per day for one stock |

---

## Frontend Components (Atomic Design)

### Atoms (`components/atoms/`)
Thin wrappers or extensions of shadcn primitives with domain-specific styling.

- **`StatBadge`** — displays a LKR value with green/red coloring based on positive/negative
- **`StockCodeTag`** — pill badge for a stock code (e.g. `JKH`)
- **`TrendIndicator`** — up/down arrow with percentage or absolute change

### Molecules (`components/molecules/`)
Simple combinations of atoms.

- **`TransactionRow`** — one table row: StockCodeTag, company name, closing price, value, StatBadge for net
- **`StockSearchCombo`** — shadcn Combobox populated with stock codes + company names; searches both fields
- **`DatePickerField`** — shadcn Calendar in a Popover, label included, constrained to available uploaded dates

### Organisms (`components/organisms/`)
Self-contained feature sections with their own data shape.

- **`UploadPanel`** — drag-and-drop zone + file input, triggers upload, shows loading state, renders extraction preview on success or error details on failure
- **`TransactionsTable`** — full buy or sell table for a day; accepts `type: 'BUY' | 'SELL'` and array of rows; uses shadcn Table
- **`NetPositionChart`** — horizontal bar chart (Recharts) of net LKR position per stock for a given day; green positive, red negative; sorted by absolute value
- **`StockTrendChart`** — line chart (Recharts) with three series: buy value, sell value, net position over time for one stock

### Templates (`components/templates/`)

- **`DashboardLayout`** — left sidebar with nav links (Daily, Stocks) + Upload button that opens a shadcn Sheet containing `UploadPanel`; main content area on the right
- **`PageShell`** — title + description header above a content slot

### Pages (`pages/`)

- **`Dashboard`** (`/`) — `DatePickerField` defaulting to latest date; side-by-side `TransactionsTable` for buys and sells; `NetPositionChart` below
- **`Stock`** (`/stock`) — `StockSearchCombo`; `StockTrendChart` below; three summary Cards (total net to date, last day activity, days tracked)

---

## Configuration

Backend reads from environment variables (`.env` file, not committed):

```
OLLAMA_API_URL=https://...       # Ollama cloud API base URL
OLLAMA_API_KEY=...               # API key if required
OLLAMA_MODEL=minimax-m3          # Model name
DATABASE_PATH=../tide-tracker.db # Path to SQLite file
```

---

## Future Extension: Telegram Bot

This phase establishes the backend pipeline cleanly so the Telegram extension requires minimal changes:

- Add a new FastAPI router `routers/telegram.py` handling the Telegram webhook
- The webhook handler downloads the image from Telegram and calls the same `vision.py` + `extractor.py` + DB save path that the upload endpoint uses
- The extraction service is already isolated — it takes bytes in, returns structured data out
- No frontend changes needed for the Telegram flow

---

## Out of Scope (Phase 1)

- Telegram bot integration
- Authentication / multi-user
- Export (CSV, PDF)
- Editing or deleting uploaded records
- Hosting / deployment
