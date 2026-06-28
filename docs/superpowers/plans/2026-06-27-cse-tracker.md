# CSE Foreign Flow Tracker — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal dashboard that extracts CSE foreign buy/sell data from broker images via an Ollama vision model, stores it in SQLite, and visualizes daily activity and per-stock trends.

**Architecture:** FastAPI backend handles image upload, Ollama cloud API calls for extraction, SQLite persistence via SQLAlchemy, and REST endpoints. Vite + React + TypeScript frontend consumes those endpoints, organized with atomic design and shadcn/ui.

**Tech Stack:** Python 3.11+, FastAPI, SQLAlchemy 2.x (sync), SQLite, httpx, Pydantic v2, Vite, React 18, TypeScript, shadcn/ui (Radix + Tailwind CSS), Recharts, React Router v6, Vitest, React Testing Library.

## Global Constraints

- Python 3.11+ required; Node 18+ required
- All backend API routes prefixed with `/api`
- SQLite file at project root: `tide-tracker.db` (must be in `.gitignore`)
- Ollama cloud API uses OpenAI-compatible chat completions format
- No authentication — personal tool only
- shadcn auto-generated components live in `frontend/src/components/ui/`
- Custom components follow atomic design: `atoms/`, `molecules/`, `organisms/`, `templates/`
- Path alias `@/` maps to `frontend/src/`
- Backend deps managed with `uv` — use `uv sync` to install, `uv run` to execute
- Run backend: `cd backend && uv run uvicorn main:app --reload` (from `tide-tracker/` root)
- Run frontend: `cd frontend && npm run dev` (from `tide-tracker/` root)

---

## File Map

```
tide-tracker/
├── backend/
│   ├── main.py
│   ├── schemas.py
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── upload.py
│   │   └── data.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── vision.py
│   │   └── extractor.py
│   ├── db/
│   │   ├── __init__.py
│   │   ├── database.py
│   │   └── models.py
│   ├── pyproject.toml
│   └── .env.example
├── tests/
│   ├── conftest.py
│   ├── test_schemas.py
│   ├── test_extractor.py
│   ├── test_upload.py
│   └── test_data.py
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                    (shadcn auto-generated)
│   │   │   ├── atoms/
│   │   │   │   ├── StatBadge.tsx
│   │   │   │   ├── StockCodeTag.tsx
│   │   │   │   └── TrendIndicator.tsx
│   │   │   ├── molecules/
│   │   │   │   ├── TransactionRow.tsx
│   │   │   │   ├── StockSearchCombo.tsx
│   │   │   │   └── DatePickerField.tsx
│   │   │   ├── organisms/
│   │   │   │   ├── TransactionsTable.tsx
│   │   │   │   ├── NetPositionChart.tsx
│   │   │   │   ├── UploadPanel.tsx
│   │   │   │   └── StockTrendChart.tsx
│   │   │   └── templates/
│   │   │       ├── DashboardLayout.tsx
│   │   │       └── PageShell.tsx
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   └── Stock.tsx
│   │   ├── api/
│   │   │   └── client.ts
│   │   ├── lib/
│   │   │   └── utils.ts              (shadcn cn helper)
│   │   ├── test/
│   │   │   └── setup.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── vite.config.ts
│   ├── vitest.config.ts
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   └── package.json
├── tide-tracker.db                   (gitignored, created at runtime)
└── .env                              (gitignored)
```

---

### Task 1: Backend Foundation — DB Layer

**Files:**
- Create: `backend/pyproject.toml`
- Create: `backend/.env.example`
- Create: `backend/__init__.py` (empty)
- Create: `backend/db/__init__.py` (empty)
- Create: `backend/db/database.py`
- Create: `backend/db/models.py`
- Create: `backend/routers/__init__.py` (empty)
- Create: `backend/services/__init__.py` (empty)
- Create: `backend/main.py`
- Create: `tests/__init__.py` (empty)
- Create: `tests/conftest.py`
- Modify: `.gitignore` — add `tide-tracker.db` and `.env`

**Interfaces:**
- Produces:
  - `get_session() -> Generator[Session, None, None]` — FastAPI dependency
  - `Base` — SQLAlchemy declarative base
  - `TradingDay` model with fields: `id`, `date`, `uploaded_at`, `transactions`
  - `Transaction` model with fields: `id`, `trading_day_id`, `type`, `code`, `company`, `closing_price`, `value_lkr`, `trading_day`

- [ ] **Step 1: Create `backend/pyproject.toml`**

```toml
[project]
name = "tide-tracker-backend"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "fastapi==0.115.0",
    "uvicorn[standard]==0.32.0",
    "sqlalchemy==2.0.36",
    "pydantic==2.9.2",
    "httpx==0.27.2",
    "python-dotenv==1.0.1",
    "python-multipart==0.0.12",
]

[dependency-groups]
dev = [
    "pytest==8.3.3",
]
```

- [ ] **Step 2: Create the virtual environment and install dependencies**

```bash
cd backend
uv sync
```

Expected: uv creates `.venv/`, installs all deps including the dev group. Output ends with `Installed N packages`.

- [ ] **Step 3: Create `backend/.env.example`**

```
OLLAMA_API_URL=https://api.ollama.ai/v1
OLLAMA_API_KEY=your_key_here
OLLAMA_MODEL=minimax-m3
DATABASE_PATH=../tide-tracker.db
```

- [ ] **Step 4: Add `tide-tracker.db`, `.env`, and `.venv/` to `.gitignore`**

Open `.gitignore` and add these lines anywhere:
```
tide-tracker.db
.env
.venv/
```

- [ ] **Step 5: Write the failing test for DB table creation**

Create `tests/conftest.py`:
```python
import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


@pytest.fixture
def client(tmp_path):
    db_path = str(tmp_path / "test.db")
    from backend.db.database import Base, get_session
    from backend.main import app

    test_engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(test_engine)
    TestSession = sessionmaker(bind=test_engine)

    def override_get_session():
        s = TestSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_session] = override_get_session
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    test_engine.dispose()
```

Create `tests/__init__.py` (empty file).

Create `tests/test_db.py`:
```python
from sqlalchemy import inspect


def test_tables_created(client):
    from backend.db.database import Base
    from sqlalchemy import create_engine
    import os

    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    assert "trading_days" in tables
    assert "transactions" in tables
```

- [ ] **Step 6: Run test to confirm it fails**

```bash
cd D:/Projects/tide-tracker
uv run pytest tests/test_db.py -v
```

Expected: `ImportError` or `ModuleNotFoundError` — modules don't exist yet.

- [ ] **Step 7: Create `backend/db/database.py`**

```python
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

DATABASE_PATH = os.environ.get("DATABASE_PATH", "./tide-tracker.db")
DATABASE_URL = f"sqlite:///{DATABASE_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


def get_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
```

- [ ] **Step 8: Create `backend/db/models.py`**

```python
from datetime import date, datetime
from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from .database import Base


class TradingDay(Base):
    __tablename__ = "trading_days"

    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(Date, unique=True, nullable=False)
    uploaded_at = Column(DateTime, server_default=func.now(), nullable=False)

    transactions = relationship(
        "Transaction", back_populates="trading_day", cascade="all, delete-orphan"
    )


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trading_day_id = Column(Integer, ForeignKey("trading_days.id"), nullable=False)
    type = Column(String(4), nullable=False)  # 'BUY' or 'SELL'
    code = Column(String(20), nullable=False)
    company = Column(String(200), nullable=False)
    closing_price = Column(Float, nullable=False)
    value_lkr = Column(Float, nullable=False)

    trading_day = relationship("TradingDay", back_populates="transactions")
```

- [ ] **Step 9: Create empty `__init__.py` files**

Create these as empty files:
- `backend/__init__.py`
- `backend/db/__init__.py`
- `backend/routers/__init__.py`
- `backend/services/__init__.py`

- [ ] **Step 10: Create `backend/main.py`**

```python
import os
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .db.database import Base, engine

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Tide Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)
```

- [ ] **Step 11: Run test to confirm it passes**

```bash
cd D:/Projects/tide-tracker
uv run pytest tests/test_db.py -v
```

Expected: `PASSED` — `trading_days` and `transactions` tables exist.

- [ ] **Step 12: Commit**

```bash
git add backend/ tests/ .gitignore
git commit -m "feat: backend foundation — DB models and FastAPI app scaffold with uv"
```

---

### Task 2: Pydantic Schemas

**Files:**
- Create: `backend/schemas.py`
- Create: `tests/test_schemas.py`

**Interfaces:**
- Consumes: Nothing from earlier tasks
- Produces:
  - `TransactionItem(code, company, closing_price, value_lkr)` — base item in extraction
  - `ExtractionResult(date, buys: list[TransactionItem], sells: list[TransactionItem])` — validated LLM output
  - `ExtractionPreview(date, buy_count, sell_count, buys, sells)` — returned from `/api/upload`, sent to `/api/upload/confirm`
  - `TransactionResponse(id, type, code, company, closing_price, value_lkr)` — DB row in API responses
  - `NetPositionItem(code, company, net_position)` — one entry in the net chart
  - `DayDetailResponse(date, buys, sells, net_positions)` — response from `GET /api/day/{date}`
  - `TradingDayListItem(date)` — one entry from `GET /api/days`
  - `StockListItem(code, company)` — one entry from `GET /api/stocks`
  - `StockTimeSeriesPoint(date, buy_value, sell_value, net_position)` — one point in the trend
  - `StockTimeSeriesResponse(code, company, series, total_net, days_tracked, last_activity)` — response from `GET /api/stock/{code}`

- [ ] **Step 1: Write the failing tests**

Create `tests/test_schemas.py`:
```python
import pytest
from datetime import date
from pydantic import ValidationError
from backend.schemas import (
    TransactionItem,
    ExtractionResult,
    ExtractionPreview,
)


def test_transaction_item_coerces_strings_to_float():
    item = TransactionItem(code="JKH", company="John Keells", closing_price="184.75", value_lkr="5234000")
    assert item.closing_price == 184.75
    assert item.value_lkr == 5_234_000.0


def test_extraction_result_parses_date_string():
    result = ExtractionResult(
        date="2024-01-15",
        buys=[{"code": "JKH", "company": "John Keells", "closing_price": 184.75, "value_lkr": 5234000.0}],
        sells=[],
    )
    assert result.date == date(2024, 1, 15)
    assert len(result.buys) == 1


def test_extraction_result_requires_date():
    with pytest.raises(ValidationError):
        ExtractionResult(buys=[], sells=[])


def test_extraction_preview_buy_sell_counts():
    preview = ExtractionPreview(
        date="2024-01-15",
        buy_count=2,
        sell_count=1,
        buys=[
            {"code": "JKH", "company": "John Keells", "closing_price": 184.75, "value_lkr": 5234000.0},
            {"code": "DIAL", "company": "Dialog", "closing_price": 8.50, "value_lkr": 120000.0},
        ],
        sells=[{"code": "JKH", "company": "John Keells", "closing_price": 184.75, "value_lkr": 2000000.0}],
    )
    assert preview.buy_count == 2
    assert preview.sell_count == 1
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
uv run pytest tests/test_schemas.py -v
```

Expected: `ImportError: cannot import name 'TransactionItem' from 'backend.schemas'`

- [ ] **Step 3: Create `backend/schemas.py`**

```python
from datetime import date
from pydantic import BaseModel


class TransactionItem(BaseModel):
    code: str
    company: str
    closing_price: float
    value_lkr: float


class ExtractionResult(BaseModel):
    date: date
    buys: list[TransactionItem]
    sells: list[TransactionItem]


class ExtractionPreview(BaseModel):
    date: date
    buy_count: int
    sell_count: int
    buys: list[TransactionItem]
    sells: list[TransactionItem]


class TransactionResponse(BaseModel):
    id: int
    type: str
    code: str
    company: str
    closing_price: float
    value_lkr: float

    model_config = {"from_attributes": True}


class NetPositionItem(BaseModel):
    code: str
    company: str
    net_position: float


class DayDetailResponse(BaseModel):
    date: date
    buys: list[TransactionResponse]
    sells: list[TransactionResponse]
    net_positions: list[NetPositionItem]


class TradingDayListItem(BaseModel):
    date: date


class StockListItem(BaseModel):
    code: str
    company: str


class StockTimeSeriesPoint(BaseModel):
    date: date
    buy_value: float
    sell_value: float
    net_position: float


class StockTimeSeriesResponse(BaseModel):
    code: str
    company: str
    series: list[StockTimeSeriesPoint]
    total_net: float
    days_tracked: int
    last_activity: date | None
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
uv run pytest tests/test_schemas.py -v
```

Expected: all 4 tests `PASSED`.

- [ ] **Step 5: Commit**

```bash
git add backend/schemas.py tests/test_schemas.py
git commit -m "feat: pydantic schemas for all API request/response types"
```

---

### Task 3: Vision & Extraction Services

**Files:**
- Create: `backend/services/vision.py`
- Create: `backend/services/extractor.py`
- Create: `tests/test_extractor.py`

**Interfaces:**
- Consumes: `ExtractionResult` from `backend.schemas`
- Produces:
  - `call_vision_api(image_bytes: bytes, prompt: str) -> str` — async, calls Ollama cloud API, returns raw text
  - `PROMPT: str` — the extraction prompt constant
  - `ParseError(message: str, raw: str)` — exception raised when model output is unparseable
  - `parse_extraction(raw: str) -> ExtractionResult` — strips markdown fences, parses JSON, validates schema

- [ ] **Step 1: Write failing tests for the extractor**

Create `tests/test_extractor.py`:
```python
import pytest
from backend.services.extractor import parse_extraction, ParseError

VALID_JSON = (
    '{"date": "2024-01-15", '
    '"buys": [{"code": "JKH", "company": "John Keells Holdings", '
    '"closing_price": 184.75, "value_lkr": 5234000.0}], '
    '"sells": []}'
)


def test_parse_valid_json():
    result = parse_extraction(VALID_JSON)
    assert result.date.year == 2024
    assert len(result.buys) == 1
    assert result.buys[0].code == "JKH"
    assert result.sells == []


def test_parse_strips_markdown_fences():
    wrapped = f"```json\n{VALID_JSON}\n```"
    result = parse_extraction(wrapped)
    assert result.date.year == 2024


def test_parse_strips_plain_code_fences():
    wrapped = f"```\n{VALID_JSON}\n```"
    result = parse_extraction(wrapped)
    assert result.date.year == 2024


def test_parse_raises_parse_error_on_invalid_json():
    with pytest.raises(ParseError) as exc_info:
        parse_extraction("not json at all")
    assert exc_info.value.raw == "not json at all"


def test_parse_raises_parse_error_on_missing_date():
    with pytest.raises(ParseError):
        parse_extraction('{"buys": [], "sells": []}')


def test_parse_coerces_numeric_strings():
    json_str = (
        '{"date": "2024-01-15", '
        '"buys": [{"code": "JKH", "company": "John Keells", '
        '"closing_price": "184.75", "value_lkr": "5234000"}], '
        '"sells": []}'
    )
    result = parse_extraction(json_str)
    assert result.buys[0].closing_price == 184.75
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
uv run pytest tests/test_extractor.py -v
```

Expected: `ImportError` — module doesn't exist yet.

- [ ] **Step 3: Create `backend/services/extractor.py`**

```python
import json
import re

from ..schemas import ExtractionResult

PROMPT = """You are a data extraction assistant. Extract structured data from this stock exchange image.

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
Extract all rows from both tables exactly as shown."""


class ParseError(Exception):
    def __init__(self, message: str, raw: str) -> None:
        super().__init__(message)
        self.raw = raw


def parse_extraction(raw: str) -> ExtractionResult:
    """Strip markdown fences, parse JSON, validate with Pydantic."""
    cleaned = re.sub(r"```(?:json)?\s*|\s*```", "", raw).strip()
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise ParseError(f"JSON parse failed: {exc}", raw) from exc
    try:
        return ExtractionResult.model_validate(data)
    except Exception as exc:
        raise ParseError(f"Schema validation failed: {exc}", raw) from exc
```

- [ ] **Step 4: Create `backend/services/vision.py`**

```python
import base64
import os

import httpx


async def call_vision_api(image_bytes: bytes, prompt: str) -> str:
    """Base64-encode image, call Ollama cloud chat completions, return raw text content."""
    api_url = os.environ["OLLAMA_API_URL"].rstrip("/")
    api_key = os.environ.get("OLLAMA_API_KEY", "")
    model = os.environ.get("OLLAMA_MODEL", "minimax-m3")

    image_b64 = base64.b64encode(image_bytes).decode("utf-8")

    payload = {
        "model": model,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"},
                    },
                ],
            }
        ],
    }

    headers = {}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(f"{api_url}/chat/completions", json=payload, headers=headers)
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
uv run pytest tests/test_extractor.py -v
```

Expected: all 6 tests `PASSED`.

- [ ] **Step 6: Commit**

```bash
git add backend/services/ tests/test_extractor.py
git commit -m "feat: vision service and extraction parser with markdown fence stripping"
```

---

### Task 4: Upload Endpoints

**Files:**
- Create: `backend/routers/upload.py`
- Modify: `backend/main.py` — register upload router
- Create: `tests/test_upload.py`

**Interfaces:**
- Consumes:
  - `call_vision_api(image_bytes: bytes, prompt: str) -> str` from `backend.services.vision`
  - `parse_extraction(raw: str) -> ExtractionResult`, `ParseError`, `PROMPT` from `backend.services.extractor`
  - `ExtractionPreview`, `TransactionItem` from `backend.schemas`
  - `TradingDay`, `Transaction` from `backend.db.models`
  - `get_session` from `backend.db.database`
- Produces:
  - `POST /api/upload` → `ExtractionPreview` (200) or error (400/422/503)
  - `POST /api/upload/confirm` → `{"saved": true, "date": "YYYY-MM-DD"}` (201) or 409

- [ ] **Step 1: Write failing tests**

Create `tests/test_upload.py`:
```python
import io
import pytest
from unittest.mock import patch, AsyncMock

MOCK_VALID = (
    '{"date": "2024-01-15", '
    '"buys": [{"code": "JKH", "company": "John Keells Holdings", '
    '"closing_price": 184.75, "value_lkr": 5234000.0}], '
    '"sells": []}'
)

PREVIEW_PAYLOAD = {
    "date": "2024-01-15",
    "buy_count": 1,
    "sell_count": 0,
    "buys": [{"code": "JKH", "company": "John Keells Holdings", "closing_price": 184.75, "value_lkr": 5234000.0}],
    "sells": [],
}


def test_upload_returns_extraction_preview(client):
    with patch("backend.services.vision.call_vision_api", new_callable=AsyncMock) as mock:
        mock.return_value = MOCK_VALID
        resp = client.post(
            "/api/upload",
            files={"file": ("test.png", io.BytesIO(b"fake-image-bytes"), "image/png")},
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["date"] == "2024-01-15"
    assert data["buy_count"] == 1
    assert data["sell_count"] == 0
    assert data["buys"][0]["code"] == "JKH"


def test_upload_returns_422_on_parse_failure(client):
    with patch("backend.services.vision.call_vision_api", new_callable=AsyncMock) as mock:
        mock.return_value = "this is not json"
        resp = client.post(
            "/api/upload",
            files={"file": ("test.png", io.BytesIO(b"fake-image-bytes"), "image/png")},
        )
    assert resp.status_code == 422
    assert resp.json()["detail"]["error"] == "parse_failed"


def test_upload_returns_503_on_api_failure(client):
    with patch("backend.services.vision.call_vision_api", new_callable=AsyncMock) as mock:
        mock.side_effect = Exception("connection refused")
        resp = client.post(
            "/api/upload",
            files={"file": ("test.png", io.BytesIO(b"fake-image-bytes"), "image/png")},
        )
    assert resp.status_code == 503
    assert resp.json()["detail"]["error"] == "vision_unavailable"


def test_upload_returns_400_on_non_image(client):
    resp = client.post(
        "/api/upload",
        files={"file": ("doc.pdf", io.BytesIO(b"pdf-bytes"), "application/pdf")},
    )
    assert resp.status_code == 400


def test_confirm_saves_to_db(client):
    resp = client.post("/api/upload/confirm", json=PREVIEW_PAYLOAD)
    assert resp.status_code == 201
    assert resp.json()["saved"] is True
    assert resp.json()["date"] == "2024-01-15"


def test_confirm_returns_409_on_duplicate_date(client):
    client.post("/api/upload/confirm", json=PREVIEW_PAYLOAD)
    resp = client.post("/api/upload/confirm", json=PREVIEW_PAYLOAD)
    assert resp.status_code == 409
    assert resp.json()["detail"]["error"] == "duplicate_date"
    assert resp.json()["detail"]["existing_date"] == "2024-01-15"
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
uv run pytest tests/test_upload.py -v
```

Expected: 404 for all endpoints — routes don't exist yet.

- [ ] **Step 3: Create `backend/routers/upload.py`**

```python
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session

from ..db.database import get_session
from ..db import models
from ..schemas import ExtractionPreview
from ..services.vision import call_vision_api
from ..services.extractor import parse_extraction, ParseError, PROMPT

router = APIRouter(prefix="/api")


@router.post("/upload", response_model=ExtractionPreview)
async def upload_image(file: UploadFile = File(...)):
    """Call Ollama vision API, return extraction preview. Does NOT write to DB."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail={"error": "invalid_image"})

    image_bytes = await file.read()

    try:
        raw = await call_vision_api(image_bytes, PROMPT)
    except Exception:
        raise HTTPException(status_code=503, detail={"error": "vision_unavailable"})

    try:
        result = parse_extraction(raw)
    except ParseError as exc:
        raise HTTPException(status_code=422, detail={"error": "parse_failed", "raw": exc.raw})

    return ExtractionPreview(
        date=result.date,
        buy_count=len(result.buys),
        sell_count=len(result.sells),
        buys=result.buys,
        sells=result.sells,
    )


@router.post("/upload/confirm", status_code=201)
def confirm_upload(preview: ExtractionPreview, db: Session = Depends(get_session)):
    """Save a confirmed extraction preview to the database."""
    existing = db.query(models.TradingDay).filter_by(date=preview.date).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail={"error": "duplicate_date", "existing_date": str(preview.date)},
        )

    trading_day = models.TradingDay(date=preview.date)
    db.add(trading_day)
    db.flush()

    for item in preview.buys:
        db.add(models.Transaction(
            trading_day_id=trading_day.id,
            type="BUY",
            code=item.code,
            company=item.company,
            closing_price=item.closing_price,
            value_lkr=item.value_lkr,
        ))

    for item in preview.sells:
        db.add(models.Transaction(
            trading_day_id=trading_day.id,
            type="SELL",
            code=item.code,
            company=item.company,
            closing_price=item.closing_price,
            value_lkr=item.value_lkr,
        ))

    db.commit()
    return {"saved": True, "date": str(preview.date)}
```

- [ ] **Step 4: Register router in `backend/main.py`**

Add to `main.py` (after the existing imports):
```python
from .routers import upload, data

app.include_router(upload.router)
```

Full updated `main.py`:
```python
import os
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .db.database import Base, engine
from .routers import upload

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Tide Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router)
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
uv run pytest tests/test_upload.py -v
```

Expected: all 6 tests `PASSED`.

- [ ] **Step 6: Commit**

```bash
git add backend/routers/upload.py backend/main.py tests/test_upload.py
git commit -m "feat: upload endpoints — extract-only and confirm-save flow"
```

---

### Task 5: Data Endpoints

**Files:**
- Create: `backend/routers/data.py`
- Modify: `backend/main.py` — register data router
- Create: `tests/test_data.py`

**Interfaces:**
- Consumes: `TradingDay`, `Transaction` models; all response schemas; `get_session`
- Produces:
  - `GET /api/days` → `list[TradingDayListItem]`
  - `GET /api/day/{date}` → `DayDetailResponse` or 404
  - `GET /api/stocks` → `list[StockListItem]`
  - `GET /api/stock/{code}` → `StockTimeSeriesResponse` or 404

- [ ] **Step 1: Write failing tests**

Create `tests/test_data.py`:
```python
import pytest


def seed_day(client, day_date: str, buys=None, sells=None):
    """Helper: save a trading day via the confirm endpoint."""
    buys = buys or [
        {"code": "JKH", "company": "John Keells Holdings", "closing_price": 184.75, "value_lkr": 5234000.0},
        {"code": "DIAL", "company": "Dialog Axiata", "closing_price": 8.50, "value_lkr": 1200000.0},
    ]
    sells = sells or [
        {"code": "JKH", "company": "John Keells Holdings", "closing_price": 184.75, "value_lkr": 2000000.0},
    ]
    client.post("/api/upload/confirm", json={
        "date": day_date,
        "buy_count": len(buys),
        "sell_count": len(sells),
        "buys": buys,
        "sells": sells,
    })


def test_list_days_returns_uploaded_dates(client):
    seed_day(client, "2024-01-15")
    seed_day(client, "2024-01-16")
    resp = client.get("/api/days")
    assert resp.status_code == 200
    dates = [d["date"] for d in resp.json()]
    assert "2024-01-15" in dates
    assert "2024-01-16" in dates


def test_list_days_ordered_descending(client):
    seed_day(client, "2024-01-14")
    seed_day(client, "2024-01-16")
    seed_day(client, "2024-01-15")
    dates = [d["date"] for d in client.get("/api/days").json()]
    assert dates == sorted(dates, reverse=True)


def test_get_day_returns_buys_and_sells(client):
    seed_day(client, "2024-01-15")
    resp = client.get("/api/day/2024-01-15")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["buys"]) == 2
    assert len(data["sells"]) == 1


def test_get_day_computes_net_positions(client):
    seed_day(client, "2024-01-15")
    net = {p["code"]: p["net_position"] for p in client.get("/api/day/2024-01-15").json()["net_positions"]}
    # JKH: 5234000 buy - 2000000 sell = 3234000
    assert net["JKH"] == pytest.approx(3234000.0)
    # DIAL: 1200000 buy - 0 sell = 1200000
    assert net["DIAL"] == pytest.approx(1200000.0)


def test_get_day_404_for_unknown_date(client):
    assert client.get("/api/day/2000-01-01").status_code == 404


def test_list_stocks_returns_distinct_codes(client):
    seed_day(client, "2024-01-15")
    seed_day(client, "2024-01-16")
    codes = [s["code"] for s in client.get("/api/stocks").json()]
    assert codes.count("JKH") == 1
    assert "DIAL" in codes


def test_get_stock_time_series(client):
    seed_day(client, "2024-01-15")
    seed_day(client, "2024-01-16")
    resp = client.get("/api/stock/JKH")
    assert resp.status_code == 200
    data = resp.json()
    assert data["code"] == "JKH"
    assert data["days_tracked"] == 2
    assert len(data["series"]) == 2


def test_get_stock_total_net(client):
    seed_day(client, "2024-01-15")
    data = client.get("/api/stock/JKH").json()
    # JKH net on 2024-01-15: 5234000 - 2000000 = 3234000
    assert data["total_net"] == pytest.approx(3234000.0)


def test_get_stock_404_for_unknown_code(client):
    assert client.get("/api/stock/UNKNOWN").status_code == 404
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
uv run pytest tests/test_data.py -v
```

Expected: 404 for all data endpoints — routes not registered yet.

- [ ] **Step 3: Create `backend/routers/data.py`**

```python
from datetime import date as DateType
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, case

from ..db.database import get_session
from ..db import models
from ..schemas import (
    TradingDayListItem,
    DayDetailResponse,
    TransactionResponse,
    NetPositionItem,
    StockListItem,
    StockTimeSeriesResponse,
    StockTimeSeriesPoint,
)

router = APIRouter(prefix="/api")


@router.get("/days", response_model=list[TradingDayListItem])
def list_days(db: Session = Depends(get_session)):
    days = db.query(models.TradingDay).order_by(models.TradingDay.date.desc()).all()
    return [TradingDayListItem(date=d.date) for d in days]


@router.get("/day/{day_date}", response_model=DayDetailResponse)
def get_day(day_date: DateType, db: Session = Depends(get_session)):
    trading_day = db.query(models.TradingDay).filter_by(date=day_date).first()
    if not trading_day:
        raise HTTPException(status_code=404, detail="Date not found")

    buys = [t for t in trading_day.transactions if t.type == "BUY"]
    sells = [t for t in trading_day.transactions if t.type == "SELL"]

    # Compute net positions per stock
    net_map: dict[str, NetPositionItem] = {}
    for t in trading_day.transactions:
        if t.code not in net_map:
            net_map[t.code] = NetPositionItem(code=t.code, company=t.company, net_position=0.0)
        if t.type == "BUY":
            net_map[t.code].net_position += t.value_lkr
        else:
            net_map[t.code].net_position -= t.value_lkr

    net_positions = sorted(net_map.values(), key=lambda x: x.net_position, reverse=True)

    def to_resp(t: models.Transaction) -> TransactionResponse:
        return TransactionResponse(
            id=t.id, type=t.type, code=t.code, company=t.company,
            closing_price=t.closing_price, value_lkr=t.value_lkr,
        )

    return DayDetailResponse(
        date=trading_day.date,
        buys=[to_resp(t) for t in buys],
        sells=[to_resp(t) for t in sells],
        net_positions=net_positions,
    )


@router.get("/stocks", response_model=list[StockListItem])
def list_stocks(db: Session = Depends(get_session)):
    rows = (
        db.query(models.Transaction.code, models.Transaction.company)
        .distinct()
        .order_by(models.Transaction.code)
        .all()
    )
    return [StockListItem(code=r.code, company=r.company) for r in rows]


@router.get("/stock/{code}", response_model=StockTimeSeriesResponse)
def get_stock(code: str, db: Session = Depends(get_session)):
    latest = (
        db.query(models.Transaction.company)
        .filter_by(code=code)
        .order_by(models.Transaction.id.desc())
        .first()
    )
    if not latest:
        raise HTTPException(status_code=404, detail="Stock not found")

    rows = (
        db.query(
            models.TradingDay.date,
            func.sum(
                case((models.Transaction.type == "BUY", models.Transaction.value_lkr), else_=0)
            ).label("buy_value"),
            func.sum(
                case((models.Transaction.type == "SELL", models.Transaction.value_lkr), else_=0)
            ).label("sell_value"),
        )
        .join(models.Transaction, models.Transaction.trading_day_id == models.TradingDay.id)
        .filter(models.Transaction.code == code)
        .group_by(models.TradingDay.date)
        .order_by(models.TradingDay.date)
        .all()
    )

    series = [
        StockTimeSeriesPoint(
            date=r.date,
            buy_value=float(r.buy_value or 0),
            sell_value=float(r.sell_value or 0),
            net_position=float(r.buy_value or 0) - float(r.sell_value or 0),
        )
        for r in rows
    ]

    return StockTimeSeriesResponse(
        code=code,
        company=latest.company,
        series=series,
        total_net=sum(p.net_position for p in series),
        days_tracked=len(series),
        last_activity=series[-1].date if series else None,
    )
```

- [ ] **Step 4: Register data router in `backend/main.py`**

```python
import os
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .db.database import Base, engine
from .routers import upload, data

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Tide Tracker API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload.router)
app.include_router(data.router)
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
uv run pytest tests/ -v
```

Expected: all tests across all test files `PASSED`.

- [ ] **Step 6: Commit**

```bash
git add backend/routers/data.py backend/main.py tests/test_data.py tests/test_db.py
git commit -m "feat: data endpoints — days, day detail, stocks, stock time series"
```

---

### Task 6: Frontend Scaffold

**Files:**
- Create: `frontend/` (Vite project)
- Create: `frontend/vite.config.ts`
- Create: `frontend/vitest.config.ts`
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/test/setup.ts`
- Create: `frontend/src/App.tsx`
- Create: `frontend/src/main.tsx`

**Interfaces:**
- Produces:
  - `api` object with typed methods: `api.days()`, `api.day(date)`, `api.stocks()`, `api.stock(code)`, `api.upload(file)`, `api.confirm(preview)`
  - All TypeScript types exported from `client.ts`: `TransactionItem`, `ExtractionPreview`, `TransactionResponse`, `NetPositionItem`, `DayDetail`, `StockListItem`, `StockTimeSeriesPoint`, `StockTimeSeries`

- [ ] **Step 1: Scaffold Vite + React + TypeScript project**

Run from `D:/Projects/tide-tracker/`:
```bash
npm create vite@6.3.5 frontend -- --template react-ts
cd frontend
npm install
```

- [ ] **Step 2: Install runtime dependencies (exact versions)**

```bash
cd frontend
npm install --save-exact react-router-dom@6.26.2 recharts@2.13.3 date-fns@3.6.0 lucide-react@0.441.0
```

- [ ] **Step 3: Install dev dependencies (exact versions)**

```bash
cd frontend
npm install --save-exact -D vitest@2.1.2 @vitejs/plugin-react@4.3.2 @testing-library/react@16.0.1 @testing-library/user-event@14.5.2 @testing-library/jest-dom@6.5.0 jsdom@25.0.1
```

- [ ] **Step 4: Initialise shadcn/ui**

```bash
cd frontend
npx shadcn@latest init
```

When prompted, answer:
- Style: **Default**
- Base color: **Slate**
- CSS variables: **yes**

- [ ] **Step 5: Install shadcn components**

```bash
cd frontend
npx shadcn@latest add button card calendar popover command table sheet alert badge
```

- [ ] **Step 6: Update `frontend/vite.config.ts`**

```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
});
```

- [ ] **Step 7: Create `frontend/vitest.config.ts`**

```typescript
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
  },
});
```

- [ ] **Step 8: Create `frontend/src/test/setup.ts`**

```typescript
import "@testing-library/jest-dom";
```

- [ ] **Step 9: Add test script to `package.json`**

Open `frontend/package.json` and add `"test": "vitest"` to the `"scripts"` section:
```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "vitest"
  }
}
```

- [ ] **Step 10: Create `frontend/src/api/client.ts`**

```typescript
const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw Object.assign(new Error(err.error ?? res.statusText), {
      status: res.status,
      detail: err,
    });
  }
  return res.json();
}

export type TransactionItem = {
  code: string;
  company: string;
  closing_price: number;
  value_lkr: number;
};

export type ExtractionPreview = {
  date: string;
  buy_count: number;
  sell_count: number;
  buys: TransactionItem[];
  sells: TransactionItem[];
};

export type TransactionResponse = {
  id: number;
  type: "BUY" | "SELL";
  code: string;
  company: string;
  closing_price: number;
  value_lkr: number;
};

export type NetPositionItem = {
  code: string;
  company: string;
  net_position: number;
};

export type DayDetail = {
  date: string;
  buys: TransactionResponse[];
  sells: TransactionResponse[];
  net_positions: NetPositionItem[];
};

export type StockListItem = {
  code: string;
  company: string;
};

export type StockTimeSeriesPoint = {
  date: string;
  buy_value: number;
  sell_value: number;
  net_position: number;
};

export type StockTimeSeries = {
  code: string;
  company: string;
  series: StockTimeSeriesPoint[];
  total_net: number;
  days_tracked: number;
  last_activity: string | null;
};

export const api = {
  days: () => request<{ date: string }[]>("/days"),

  day: (date: string) => request<DayDetail>(`/day/${date}`),

  stocks: () => request<StockListItem[]>("/stocks"),

  stock: (code: string) => request<StockTimeSeries>(`/stock/${code}`),

  upload: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<ExtractionPreview>("/upload", { method: "POST", body: fd });
  },

  confirm: (preview: ExtractionPreview) =>
    request<{ saved: boolean; date: string }>("/upload/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preview),
    }),
};
```

- [ ] **Step 11: Create `frontend/src/App.tsx`**

```tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { DashboardLayout } from "@/components/templates/DashboardLayout";
import { Dashboard } from "@/pages/Dashboard";
import { Stock } from "@/pages/Stock";

export default function App() {
  return (
    <BrowserRouter>
      <DashboardLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/stock" element={<Stock />} />
        </Routes>
      </DashboardLayout>
    </BrowserRouter>
  );
}
```

- [ ] **Step 12: Create placeholder pages so App.tsx compiles**

Create `frontend/src/pages/Dashboard.tsx`:
```tsx
export function Dashboard() {
  return <div>Dashboard</div>;
}
```

Create `frontend/src/pages/Stock.tsx`:
```tsx
export function Stock() {
  return <div>Stock</div>;
}
```

Create `frontend/src/components/templates/DashboardLayout.tsx`:
```tsx
type Props = { children: React.ReactNode };
export function DashboardLayout({ children }: Props) {
  return <div>{children}</div>;
}
```

- [ ] **Step 13: Update `frontend/src/main.tsx`**

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
```

- [ ] **Step 14: Write a smoke test**

Create `frontend/src/App.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

test("app renders without crashing", () => {
  render(<App />);
  expect(document.body).toBeTruthy();
});
```

- [ ] **Step 15: Run tests to confirm they pass**

```bash
cd frontend
npm test -- --run
```

Expected: `PASS` — app renders without errors.

- [ ] **Step 16: Commit**

```bash
cd D:/Projects/tide-tracker
git add frontend/
git commit -m "feat: frontend scaffold — Vite + React + shadcn + API client + routing"
```

---

### Task 7: Atom and Molecule Components

**Files:**
- Create: `frontend/src/components/atoms/StatBadge.tsx`
- Create: `frontend/src/components/atoms/StockCodeTag.tsx`
- Create: `frontend/src/components/atoms/TrendIndicator.tsx`
- Create: `frontend/src/components/molecules/TransactionRow.tsx`
- Create: `frontend/src/components/molecules/StockSearchCombo.tsx`
- Create: `frontend/src/components/molecules/DatePickerField.tsx`
- Create: `frontend/src/components/atoms/__tests__/StatBadge.test.tsx`
- Create: `frontend/src/components/molecules/__tests__/TransactionRow.test.tsx`

**Interfaces:**
- Consumes: shadcn `Button`, `Command`, `Popover`, `Calendar`, `Table`; `TransactionResponse` from `client.ts`
- Produces:
  - `StatBadge({ value: number, format?: (v: number) => string, className?: string })`
  - `StockCodeTag({ code: string, className?: string })`
  - `TrendIndicator({ value: number, className?: string })`
  - `TransactionRow({ transaction: TransactionItem })`
  - `StockSearchCombo({ stocks: StockListItem[], value: string, onChange: (code: string) => void })`
  - `DatePickerField({ availableDates: string[], value: string | null, onChange: (date: string) => void })`

- [ ] **Step 1: Write failing tests for atoms**

Create `frontend/src/components/atoms/__tests__/StatBadge.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { StatBadge } from "../StatBadge";

test("shows green styling for positive value", () => {
  render(<StatBadge value={1_000_000} />);
  const el = screen.getByText(/\+1\.00M/);
  expect(el).toHaveClass("text-green-800");
});

test("shows red styling for negative value", () => {
  render(<StatBadge value={-500_000} />);
  const el = screen.getByText(/-0\.50M/);
  expect(el).toHaveClass("text-red-800");
});

test("uses custom format function", () => {
  render(<StatBadge value={42} format={(v) => `$${v}`} />);
  expect(screen.getByText("$42")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd frontend
npm test -- --run src/components/atoms/__tests__/StatBadge.test.tsx
```

Expected: `Cannot find module '../StatBadge'`

- [ ] **Step 3: Create `frontend/src/components/atoms/StatBadge.tsx`**

```tsx
import { cn } from "@/lib/utils";

type Props = {
  value: number;
  format?: (v: number) => string;
  className?: string;
};

const defaultFormat = (v: number) =>
  `${v >= 0 ? "+" : ""}${(v / 1_000_000).toFixed(2)}M`;

export function StatBadge({ value, format = defaultFormat, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold tabular-nums",
        value >= 0
          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
          : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
        className
      )}
    >
      {format(value)}
    </span>
  );
}
```

- [ ] **Step 4: Create `frontend/src/components/atoms/StockCodeTag.tsx`**

```tsx
import { cn } from "@/lib/utils";

type Props = { code: string; className?: string };

export function StockCodeTag({ code, className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-mono font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
        className
      )}
    >
      {code}
    </span>
  );
}
```

- [ ] **Step 5: Create `frontend/src/components/atoms/TrendIndicator.tsx`**

```tsx
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

type Props = { value: number; className?: string };

export function TrendIndicator({ value, className }: Props) {
  if (value > 0) return <TrendingUp className={cn("h-4 w-4 text-green-500", className)} />;
  if (value < 0) return <TrendingDown className={cn("h-4 w-4 text-red-500", className)} />;
  return <Minus className={cn("h-4 w-4 text-slate-400", className)} />;
}
```

- [ ] **Step 6: Write failing test for TransactionRow**

Create `frontend/src/components/molecules/__tests__/TransactionRow.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { Table, TableBody } from "@/components/ui/table";
import { TransactionRow } from "../TransactionRow";

const transaction = {
  code: "JKH",
  company: "John Keells Holdings",
  closing_price: 184.75,
  value_lkr: 5_234_000,
};

test("renders stock code as a tag", () => {
  render(
    <Table>
      <TableBody>
        <TransactionRow transaction={transaction} />
      </TableBody>
    </Table>
  );
  expect(screen.getByText("JKH")).toBeInTheDocument();
  expect(screen.getByText("John Keells Holdings")).toBeInTheDocument();
  expect(screen.getByText("184.75")).toBeInTheDocument();
});
```

- [ ] **Step 7: Create `frontend/src/components/molecules/TransactionRow.tsx`**

```tsx
import { TableCell, TableRow } from "@/components/ui/table";
import { StockCodeTag } from "@/components/atoms/StockCodeTag";
import type { TransactionItem } from "@/api/client";

type Props = { transaction: TransactionItem };

export function TransactionRow({ transaction }: Props) {
  const { code, company, closing_price, value_lkr } = transaction;
  return (
    <TableRow>
      <TableCell>
        <StockCodeTag code={code} />
      </TableCell>
      <TableCell className="text-sm text-slate-600 dark:text-slate-400">{company}</TableCell>
      <TableCell className="tabular-nums text-right">{closing_price.toFixed(2)}</TableCell>
      <TableCell className="tabular-nums text-right font-medium">
        {(value_lkr / 1_000_000).toFixed(2)}M
      </TableCell>
    </TableRow>
  );
}
```

- [ ] **Step 8: Create `frontend/src/components/molecules/StockSearchCombo.tsx`**

```tsx
import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { StockListItem } from "@/api/client";

type Props = {
  stocks: StockListItem[];
  value: string;
  onChange: (code: string) => void;
};

export function StockSearchCombo({ stocks, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const selected = stocks.find((s) => s.code === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" role="combobox" className="w-80 justify-between">
          {selected ? `${selected.code} — ${selected.company}` : "Select stock..."}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Search code or company..." />
          <CommandList>
            <CommandEmpty>No stock found.</CommandEmpty>
            <CommandGroup>
              {stocks.map((s) => (
                <CommandItem
                  key={s.code}
                  value={`${s.code} ${s.company}`}
                  onSelect={() => {
                    onChange(s.code);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn("mr-2 h-4 w-4", value === s.code ? "opacity-100" : "opacity-0")}
                  />
                  <span className="font-mono mr-2">{s.code}</span>
                  <span className="text-slate-500 text-sm truncate">{s.company}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 9: Create `frontend/src/components/molecules/DatePickerField.tsx`**

```tsx
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Props = {
  availableDates: string[]; // YYYY-MM-DD
  value: string | null;
  onChange: (date: string) => void;
};

export function DatePickerField({ availableDates, value, onChange }: Props) {
  const dateSet = new Set(availableDates);
  const selected = value ? new Date(value + "T00:00:00") : undefined;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn("w-52 justify-start text-left font-normal", !value && "text-muted-foreground")}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {selected ? format(selected, "dd MMM yyyy") : "Pick a date"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(d) => d && onChange(format(d, "yyyy-MM-dd"))}
          disabled={(d) => !dateSet.has(format(d, "yyyy-MM-dd"))}
        />
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 10: Run all frontend tests to confirm they pass**

```bash
cd frontend
npm test -- --run
```

Expected: all tests `PASSED`.

- [ ] **Step 11: Commit**

```bash
cd D:/Projects/tide-tracker
git add frontend/src/components/atoms/ frontend/src/components/molecules/
git commit -m "feat: atom and molecule components — StatBadge, StockCodeTag, TrendIndicator, TransactionRow, StockSearchCombo, DatePickerField"
```

---

### Task 8: Daily Data Organisms — TransactionsTable + NetPositionChart

**Files:**
- Create: `frontend/src/components/organisms/TransactionsTable.tsx`
- Create: `frontend/src/components/organisms/NetPositionChart.tsx`
- Create: `frontend/src/components/organisms/__tests__/TransactionsTable.test.tsx`

**Interfaces:**
- Consumes: `TransactionRow` from molecules; `TransactionItem` from `client.ts`; Recharts
- Produces:
  - `TransactionsTable({ type: "BUY" | "SELL", rows: TransactionItem[] })`
  - `NetPositionChart({ data: NetPositionItem[] })`

- [ ] **Step 1: Write failing test**

Create `frontend/src/components/organisms/__tests__/TransactionsTable.test.tsx`:
```tsx
import { render, screen } from "@testing-library/react";
import { TransactionsTable } from "../TransactionsTable";

const rows = [
  { code: "JKH", company: "John Keells Holdings", closing_price: 184.75, value_lkr: 5_234_000 },
  { code: "DIAL", company: "Dialog Axiata", closing_price: 8.50, value_lkr: 1_200_000 },
];

test("renders buy table with header and rows", () => {
  render(<TransactionsTable type="BUY" rows={rows} />);
  expect(screen.getByText("Foreign Buys")).toBeInTheDocument();
  expect(screen.getByText("JKH")).toBeInTheDocument();
  expect(screen.getByText("DIAL")).toBeInTheDocument();
});

test("renders sell table with correct header", () => {
  render(<TransactionsTable type="SELL" rows={rows} />);
  expect(screen.getByText("Foreign Sells")).toBeInTheDocument();
});

test("shows empty state when no rows", () => {
  render(<TransactionsTable type="BUY" rows={[]} />);
  expect(screen.getByText(/no buys recorded/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd frontend
npm test -- --run src/components/organisms/__tests__/TransactionsTable.test.tsx
```

Expected: `Cannot find module '../TransactionsTable'`

- [ ] **Step 3: Create `frontend/src/components/organisms/TransactionsTable.tsx`**

```tsx
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TransactionRow } from "@/components/molecules/TransactionRow";
import type { TransactionItem } from "@/api/client";

type Props = {
  type: "BUY" | "SELL";
  rows: TransactionItem[];
};

export function TransactionsTable({ type, rows }: Props) {
  const label = type === "BUY" ? "Foreign Buys" : "Foreign Sells";

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </h3>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Company</TableHead>
            <TableHead className="text-right">Price (LKR)</TableHead>
            <TableHead className="text-right">Value</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <td colSpan={4} className="py-4 text-center text-sm text-slate-400">
                No {type.toLowerCase()}s recorded
              </td>
            </TableRow>
          ) : (
            rows.map((t, i) => <TransactionRow key={i} transaction={t} />)
          )}
        </TableBody>
      </Table>
    </div>
  );
}
```

- [ ] **Step 4: Create `frontend/src/components/organisms/NetPositionChart.tsx`**

```tsx
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { NetPositionItem } from "@/api/client";

type Props = { data: NetPositionItem[] };

const fmt = (v: number) => `${(v / 1_000_000).toFixed(1)}M`;

export function NetPositionChart({ data }: Props) {
  const sorted = [...data].sort(
    (a, b) => Math.abs(b.net_position) - Math.abs(a.net_position)
  );

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Net Foreign Position
      </h3>
      <ResponsiveContainer width="100%" height={Math.max(200, sorted.length * 36)}>
        <BarChart data={sorted} layout="vertical" margin={{ left: 16, right: 32 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11 }} />
          <YAxis
            type="category"
            dataKey="code"
            tick={{ fontSize: 11, fontFamily: "monospace" }}
            width={56}
          />
          <Tooltip
            formatter={(v: number) => [`LKR ${fmt(v)}`, "Net Position"]}
          />
          <Bar dataKey="net_position" radius={[0, 3, 3, 0]}>
            {sorted.map((entry, i) => (
              <Cell
                key={i}
                fill={entry.net_position >= 0 ? "#22c55e" : "#ef4444"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
```

- [ ] **Step 5: Run tests to confirm they pass**

```bash
cd frontend
npm test -- --run
```

Expected: all tests `PASSED`.

- [ ] **Step 6: Commit**

```bash
cd D:/Projects/tide-tracker
git add frontend/src/components/organisms/TransactionsTable.tsx frontend/src/components/organisms/NetPositionChart.tsx frontend/src/components/organisms/__tests__/
git commit -m "feat: TransactionsTable and NetPositionChart organisms"
```

---

### Task 9: Upload Organism — UploadPanel

**Files:**
- Create: `frontend/src/components/organisms/UploadPanel.tsx`
- Create: `frontend/src/components/organisms/__tests__/UploadPanel.test.tsx`

**Interfaces:**
- Consumes: `api.upload()`, `api.confirm()` from `client.ts`; `TransactionsTable` organism; shadcn `Button`, `Alert`, `Sheet`
- Produces: `UploadPanel({ onSaved?: () => void })`

- [ ] **Step 1: Write failing tests**

Create `frontend/src/components/organisms/__tests__/UploadPanel.test.tsx`:
```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { UploadPanel } from "../UploadPanel";
import { api } from "@/api/client";

vi.mock("@/api/client", () => ({
  api: {
    upload: vi.fn(),
    confirm: vi.fn(),
  },
}));

const mockPreview = {
  date: "2024-01-15",
  buy_count: 1,
  sell_count: 0,
  buys: [{ code: "JKH", company: "John Keells Holdings", closing_price: 184.75, value_lkr: 5234000 }],
  sells: [],
};

test("shows upload zone in idle state", () => {
  render(<UploadPanel />);
  expect(screen.getByText(/drag & drop/i)).toBeInTheDocument();
});

test("shows extraction preview after successful upload", async () => {
  vi.mocked(api.upload).mockResolvedValueOnce(mockPreview);
  render(<UploadPanel />);
  const file = new File(["img"], "report.png", { type: "image/png" });
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, file);
  await waitFor(() => {
    expect(screen.getByText("Confirm & Save")).toBeInTheDocument();
  });
  expect(screen.getByText("JKH")).toBeInTheDocument();
});

test("shows error message on parse failure", async () => {
  vi.mocked(api.upload).mockRejectedValueOnce(
    Object.assign(new Error("parse_failed"), { detail: { error: "parse_failed", raw: "bad output" } })
  );
  render(<UploadPanel />);
  const file = new File(["img"], "report.png", { type: "image/png" });
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, file);
  await waitFor(() => {
    expect(screen.getByText(/could not extract/i)).toBeInTheDocument();
  });
});

test("calls onSaved after confirm", async () => {
  vi.mocked(api.upload).mockResolvedValueOnce(mockPreview);
  vi.mocked(api.confirm).mockResolvedValueOnce({ saved: true, date: "2024-01-15" });
  const onSaved = vi.fn();
  render(<UploadPanel onSaved={onSaved} />);
  const file = new File(["img"], "report.png", { type: "image/png" });
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  await userEvent.upload(input, file);
  await waitFor(() => screen.getByText("Confirm & Save"));
  await userEvent.click(screen.getByText("Confirm & Save"));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
cd frontend
npm test -- --run src/components/organisms/__tests__/UploadPanel.test.tsx
```

Expected: `Cannot find module '../UploadPanel'`

- [ ] **Step 3: Create `frontend/src/components/organisms/UploadPanel.tsx`**

```tsx
import { useState, useCallback } from "react";
import { Upload, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TransactionsTable } from "@/components/organisms/TransactionsTable";
import { api, type ExtractionPreview } from "@/api/client";

type State =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "preview"; data: ExtractionPreview }
  | { phase: "saving"; data: ExtractionPreview }
  | { phase: "saved"; date: string }
  | { phase: "error"; message: string; raw?: string };

type Props = { onSaved?: () => void };

export function UploadPanel({ onSaved }: Props) {
  const [state, setState] = useState<State>({ phase: "idle" });
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setState({ phase: "loading" });
    try {
      const preview = await api.upload(file);
      setState({ phase: "preview", data: preview });
    } catch (err: any) {
      const detail = err.detail ?? {};
      if (detail.error === "parse_failed") {
        setState({ phase: "error", message: "Could not extract data from image.", raw: detail.raw });
      } else if (detail.error === "vision_unavailable") {
        setState({ phase: "error", message: "Vision API is unreachable. Check your OLLAMA_API_URL." });
      } else {
        setState({ phase: "error", message: err.message ?? "Upload failed." });
      }
    }
  }, []);

  const handleConfirm = async () => {
    if (state.phase !== "preview") return;
    const { data } = state;
    setState({ phase: "saving", data });
    try {
      const res = await api.confirm(data);
      setState({ phase: "saved", date: res.date });
      onSaved?.();
    } catch (err: any) {
      const detail = err.detail ?? {};
      if (detail.error === "duplicate_date") {
        setState({ phase: "error", message: `Date ${detail.existing_date} already exists in the database.` });
      } else {
        setState({ phase: "error", message: err.message ?? "Save failed." });
      }
    }
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  if (state.phase === "preview" || state.phase === "saving") {
    const { data } = state;
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-500">
          Extracted from <span className="font-semibold text-slate-800 dark:text-slate-200">{data.date}</span>. Review and confirm.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TransactionsTable type="BUY" rows={data.buys} />
          <TransactionsTable type="SELL" rows={data.sells} />
        </div>
        <div className="flex gap-2">
          <Button onClick={handleConfirm} disabled={state.phase === "saving"}>
            {state.phase === "saving" ? "Saving..." : "Confirm & Save"}
          </Button>
          <Button
            variant="outline"
            onClick={() => setState({ phase: "idle" })}
            disabled={state.phase === "saving"}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  if (state.phase === "saved") {
    return (
      <div className="space-y-3">
        <Alert className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-700 dark:text-green-400">
            Saved trading data for {state.date}.
          </AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => setState({ phase: "idle" })}>
          Upload Another
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {state.phase === "error" && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {state.message}
            {state.raw && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs">Raw model output</summary>
                <pre className="mt-1 max-h-40 overflow-auto rounded bg-black/10 p-2 text-xs">{state.raw}</pre>
              </details>
            )}
          </AlertDescription>
        </Alert>
      )}
      <label
        className={cn(
          "flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed p-10 transition-colors",
          dragging
            ? "border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20"
            : "border-slate-300 hover:border-slate-400 dark:border-slate-600"
        )}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        {state.phase === "loading" ? (
          <p className="text-sm text-slate-500">Extracting data from image...</p>
        ) : (
          <>
            <Upload className="h-8 w-8 text-slate-400" />
            <p className="text-sm text-slate-500">Drag & drop an image, or click to browse</p>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
          </>
        )}
      </label>
    </div>
  );
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
cd frontend
npm test -- --run src/components/organisms/__tests__/UploadPanel.test.tsx
```

Expected: all 4 tests `PASSED`.

- [ ] **Step 5: Commit**

```bash
cd D:/Projects/tide-tracker
git add frontend/src/components/organisms/UploadPanel.tsx frontend/src/components/organisms/__tests__/UploadPanel.test.tsx
git commit -m "feat: UploadPanel organism — two-step extract/confirm flow with drag-drop"
```

---

### Task 10: Stock Trend Organism — StockTrendChart

**Files:**
- Create: `frontend/src/components/organisms/StockTrendChart.tsx`
- Create: `frontend/src/components/organisms/__tests__/StockTrendChart.test.tsx`

**Interfaces:**
- Consumes: Recharts; `StockTimeSeriesPoint` from `client.ts`
- Produces: `StockTrendChart({ series: StockTimeSeriesPoint[] })`

- [ ] **Step 1: Write failing test**

Create `frontend/src/components/organisms/__tests__/StockTrendChart.test.tsx`:
```tsx
import { render } from "@testing-library/react";
import { StockTrendChart } from "../StockTrendChart";

const series = [
  { date: "2024-01-15", buy_value: 5_234_000, sell_value: 2_000_000, net_position: 3_234_000 },
  { date: "2024-01-16", buy_value: 3_000_000, sell_value: 4_000_000, net_position: -1_000_000 },
];

test("renders without crashing with series data", () => {
  const { container } = render(<StockTrendChart series={series} />);
  expect(container.firstChild).toBeTruthy();
});

test("renders empty state with no data", () => {
  const { container } = render(<StockTrendChart series={[]} />);
  expect(container.firstChild).toBeTruthy();
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd frontend
npm test -- --run src/components/organisms/__tests__/StockTrendChart.test.tsx
```

Expected: `Cannot find module '../StockTrendChart'`

- [ ] **Step 3: Create `frontend/src/components/organisms/StockTrendChart.tsx`**

```tsx
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { format } from "date-fns";
import type { StockTimeSeriesPoint } from "@/api/client";

type Props = { series: StockTimeSeriesPoint[] };

const fmt = (v: number) => `${(v / 1_000_000).toFixed(1)}M`;

export function StockTrendChart({ series }: Props) {
  if (series.length === 0) {
    return <p className="text-sm text-slate-400">No data available for this stock.</p>;
  }

  const data = series.map((p) => ({
    ...p,
    label: format(new Date(p.date + "T00:00:00"), "dd MMM"),
  }));

  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart data={data} margin={{ left: 8, right: 16 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
        <YAxis tickFormatter={fmt} tick={{ fontSize: 11 }} />
        <Tooltip formatter={(v: number) => `LKR ${fmt(v)}`} />
        <Legend />
        <Line
          type="monotone"
          dataKey="buy_value"
          stroke="#22c55e"
          name="Buy Value"
          dot={false}
          strokeWidth={2}
        />
        <Line
          type="monotone"
          dataKey="sell_value"
          stroke="#ef4444"
          name="Sell Value"
          dot={false}
          strokeWidth={2}
        />
        <Line
          type="monotone"
          dataKey="net_position"
          stroke="#3b82f6"
          name="Net Position"
          dot={false}
          strokeWidth={2}
          strokeDasharray="4 2"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
cd frontend
npm test -- --run
```

Expected: all tests `PASSED`.

- [ ] **Step 5: Commit**

```bash
cd D:/Projects/tide-tracker
git add frontend/src/components/organisms/StockTrendChart.tsx frontend/src/components/organisms/__tests__/StockTrendChart.test.tsx
git commit -m "feat: StockTrendChart organism — buy/sell/net line chart over time"
```

---

### Task 11: Templates and Pages — Final Wiring

**Files:**
- Replace: `frontend/src/components/templates/DashboardLayout.tsx` (placeholder → full implementation)
- Create: `frontend/src/components/templates/PageShell.tsx`
- Replace: `frontend/src/pages/Dashboard.tsx` (placeholder → full implementation)
- Replace: `frontend/src/pages/Stock.tsx` (placeholder → full implementation)
- Create: `frontend/src/pages/__tests__/Dashboard.test.tsx`

**Interfaces:**
- Consumes: All organisms; `DayDetail`, `StockTimeSeries` from `client.ts`; all molecules and atoms
- Produces: Working two-page app

- [ ] **Step 1: Write failing test for Dashboard page**

Create `frontend/src/pages/__tests__/Dashboard.test.tsx`:
```tsx
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { Dashboard } from "../Dashboard";
import { api } from "@/api/client";

vi.mock("@/api/client", () => ({
  api: {
    days: vi.fn(),
    day: vi.fn(),
  },
}));

const mockDay = {
  date: "2024-01-15",
  buys: [{ code: "JKH", company: "John Keells Holdings", closing_price: 184.75, value_lkr: 5234000, id: 1, type: "BUY" as const }],
  sells: [],
  net_positions: [{ code: "JKH", company: "John Keells Holdings", net_position: 5234000 }],
};

test("shows empty state when no days uploaded", async () => {
  vi.mocked(api.days).mockResolvedValueOnce([]);
  render(<MemoryRouter><Dashboard /></MemoryRouter>);
  await waitFor(() => {
    expect(screen.getByText(/no data yet/i)).toBeInTheDocument();
  });
});

test("loads and displays the latest day's data", async () => {
  vi.mocked(api.days).mockResolvedValueOnce([{ date: "2024-01-15" }]);
  vi.mocked(api.day).mockResolvedValueOnce(mockDay);
  render(<MemoryRouter><Dashboard /></MemoryRouter>);
  await waitFor(() => {
    expect(screen.getByText("JKH")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
cd frontend
npm test -- --run src/pages/__tests__/Dashboard.test.tsx
```

Expected: fails because `Dashboard` is a placeholder returning `<div>Dashboard</div>`.

- [ ] **Step 3: Create `frontend/src/components/templates/PageShell.tsx`**

```tsx
type Props = {
  title: string;
  description?: string;
  children: React.ReactNode;
};

export function PageShell({ title, description, children }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}
```

- [ ] **Step 4: Replace `frontend/src/components/templates/DashboardLayout.tsx`**

```tsx
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { BarChart2, TrendingUp, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { UploadPanel } from "@/components/organisms/UploadPanel";

type Props = { children: React.ReactNode };

const NAV_ITEMS = [
  { to: "/", label: "Daily View", Icon: BarChart2 },
  { to: "/stock", label: "Stock Trends", Icon: TrendingUp },
];

export function DashboardLayout({ children }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="flex w-56 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="p-4 pb-2">
          <h1 className="text-lg font-bold text-slate-800 dark:text-slate-100">Tide Tracker</h1>
          <p className="text-xs text-slate-500">CSE Foreign Flow</p>
        </div>
        <nav className="flex-1 space-y-1 px-2 py-2">
          {NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                    : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800/50"
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button className="w-full gap-2" size="sm">
                <Upload className="h-4 w-4" />
                Upload Image
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full max-w-2xl overflow-y-auto sm:max-w-2xl"
            >
              <SheetHeader>
                <SheetTitle>Upload Daily Report</SheetTitle>
              </SheetHeader>
              <div className="mt-4">
                <UploadPanel onSaved={() => setSheetOpen(false)} />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </aside>
      <main className="flex-1 overflow-auto p-6">{children}</main>
    </div>
  );
}
```

- [ ] **Step 5: Replace `frontend/src/pages/Dashboard.tsx`**

```tsx
import { useEffect, useState } from "react";
import { PageShell } from "@/components/templates/PageShell";
import { DatePickerField } from "@/components/molecules/DatePickerField";
import { TransactionsTable } from "@/components/organisms/TransactionsTable";
import { NetPositionChart } from "@/components/organisms/NetPositionChart";
import { api, type DayDetail } from "@/api/client";

export function Dashboard() {
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [dayDetail, setDayDetail] = useState<DayDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.days().then((days) => {
      const dates = days.map((d) => d.date);
      setAvailableDates(dates);
      if (dates.length > 0) setSelectedDate(dates[0]);
    });
  }, []);

  useEffect(() => {
    if (!selectedDate) return;
    setLoading(true);
    api
      .day(selectedDate)
      .then((d) => { setDayDetail(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [selectedDate]);

  return (
    <PageShell
      title="Daily View"
      description="Foreign buy & sell activity for a trading day"
    >
      {availableDates.length === 0 && !loading ? (
        <p className="text-sm text-slate-400">
          No data yet. Upload an image to get started.
        </p>
      ) : (
        <>
          <DatePickerField
            availableDates={availableDates}
            value={selectedDate}
            onChange={setSelectedDate}
          />
          {loading && <p className="text-sm text-slate-400">Loading...</p>}
          {dayDetail && !loading && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <TransactionsTable type="BUY" rows={dayDetail.buys} />
                <TransactionsTable type="SELL" rows={dayDetail.sells} />
              </div>
              <NetPositionChart data={dayDetail.net_positions} />
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}
```

- [ ] **Step 6: Replace `frontend/src/pages/Stock.tsx`**

```tsx
import { useEffect, useState } from "react";
import { PageShell } from "@/components/templates/PageShell";
import { StockSearchCombo } from "@/components/molecules/StockSearchCombo";
import { StockTrendChart } from "@/components/organisms/StockTrendChart";
import { StatBadge } from "@/components/atoms/StatBadge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, type StockListItem, type StockTimeSeries } from "@/api/client";

export function Stock() {
  const [stocks, setStocks] = useState<StockListItem[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>("");
  const [timeSeries, setTimeSeries] = useState<StockTimeSeries | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.stocks().then(setStocks);
  }, []);

  useEffect(() => {
    if (!selectedCode) return;
    setLoading(true);
    api
      .stock(selectedCode)
      .then((ts) => { setTimeSeries(ts); setLoading(false); })
      .catch(() => setLoading(false));
  }, [selectedCode]);

  return (
    <PageShell
      title="Stock Trends"
      description="Foreign flow history for a single stock"
    >
      <StockSearchCombo stocks={stocks} value={selectedCode} onChange={setSelectedCode} />
      {!selectedCode && (
        <p className="text-sm text-slate-400">Select a stock to view its trend.</p>
      )}
      {loading && <p className="text-sm text-slate-400">Loading...</p>}
      {timeSeries && !loading && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Total Net Position
                </CardTitle>
              </CardHeader>
              <CardContent>
                <StatBadge
                  value={timeSeries.total_net}
                  format={(v) => `${v >= 0 ? "+" : ""}${(v / 1_000_000).toFixed(2)}M`}
                  className="text-sm"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Days Tracked
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{timeSeries.days_tracked}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-1">
                <CardTitle className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Last Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">
                  {timeSeries.last_activity ?? "—"}
                </p>
              </CardContent>
            </Card>
          </div>
          <StockTrendChart series={timeSeries.series} />
        </div>
      )}
    </PageShell>
  );
}
```

- [ ] **Step 7: Run all tests to confirm they pass**

```bash
cd frontend
npm test -- --run
```

Expected: all tests `PASSED`.

- [ ] **Step 8: Smoke test the full app manually**

Start the backend:
```bash
cd D:/Projects/tide-tracker/backend
# Create .env from .env.example and fill in your OLLAMA_API_URL etc.
uv run uvicorn main:app --reload
```

Start the frontend:
```bash
cd D:/Projects/tide-tracker/frontend
npm run dev
```

Open `http://localhost:5173`. Verify:
- Sidebar renders with "Daily View" and "Stock Trends" links
- "Upload Image" button opens a sheet with drag-drop zone
- Dashboard shows "No data yet" message
- Upload a real broker image and confirm the extraction preview appears

- [ ] **Step 9: Commit**

```bash
cd D:/Projects/tide-tracker
git add frontend/src/components/templates/ frontend/src/pages/
git commit -m "feat: layout templates and full page wiring — Dashboard and Stock pages complete"
```
