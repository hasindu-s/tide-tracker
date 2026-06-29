# Backend Exception Logging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `logging` to two backend files so exception details (message + full traceback) print to the uvicorn console when the vision API fails.

**Architecture:** Python's stdlib `logging` module; `logging.getLogger(__name__)` hooks into the logging system FastAPI/uvicorn already initialises at startup. `logger.exception()` emits the current exception's message and traceback in one call. No configuration required.

**Tech Stack:** Python 3.11+ stdlib `logging`; no new packages.

## Global Constraints

- Python 3.11+; all commands run from `backend/` directory: `cd backend && uv run ...`
- No new dependencies — `logging` is stdlib
- Do not change HTTP status codes or response body shapes
- Do not add configuration files or environment variables

---

### Task 1: Add exception logging to upload router and vision service

**Files:**
- Modify: `backend/routers/upload.py`
- Modify: `backend/services/vision.py`

**Interfaces:**
- Produces: same public interfaces unchanged; adds stderr/log output as a side-effect only

- [ ] **Step 1: Edit `backend/routers/upload.py`**

Replace the entire file with:

```python
import logging

from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session

from db.database import get_session
from db import models
from schemas import ExtractionPreview
import services.vision as vision_service
from services.extractor import parse_extraction, ParseError, PROMPT

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/upload")


@router.post("", response_model=ExtractionPreview)
async def upload_image(file: UploadFile = File(...)):
    """Call Ollama vision API, return extraction preview. Does NOT write to DB."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail={"error": "invalid_image"})

    image_bytes = await file.read()

    try:
        raw = await vision_service.call_vision_api(image_bytes, PROMPT)
    except Exception:
        logger.exception("Vision API call failed")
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


@router.post("/confirm", status_code=201)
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

The only changes from the original are:
- `import logging` added at the top
- `logger = logging.getLogger(__name__)` added after imports
- `logger.exception("Vision API call failed")` added as the first line inside the `except Exception:` block

- [ ] **Step 2: Edit `backend/services/vision.py`**

Replace the entire file with:

```python
import base64
import logging
import os

import httpx

logger = logging.getLogger(__name__)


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
        try:
            response = await client.post(f"{api_url}/chat", json=payload, headers=headers)
            response.raise_for_status()
            return response.json()["choices"][0]["message"]["content"]
        except Exception:
            logger.exception(
                "Ollama API request failed (url=%s, model=%s)", api_url, model
            )
            raise
```

The only changes from the original are:
- `import logging` added (alphabetically between `import base64` and `import os`)
- `logger = logging.getLogger(__name__)` added after imports
- The `client.post()` + `raise_for_status()` + `return` lines wrapped in a `try/except` that logs and re-raises

`raise` with no argument re-raises the original exception unchanged, so `upload.py`'s `except Exception:` still catches it and returns the 503 as before.

- [ ] **Step 3: Run the upload test suite**

```bash
cd backend
uv run pytest tests/test_upload.py -v
```

Expected:
```
tests/test_upload.py::test_upload_returns_extraction_preview PASSED
tests/test_upload.py::test_upload_returns_422_on_parse_failure PASSED
tests/test_upload.py::test_upload_returns_503_on_api_failure PASSED
tests/test_upload.py::test_upload_returns_400_on_non_image PASSED
tests/test_upload.py::test_confirm_saves_to_db PASSED
tests/test_upload.py::test_confirm_returns_409_on_duplicate_date PASSED

6 passed
```

- [ ] **Step 4: Run the full test suite**

```bash
uv run pytest -v
```

Expected: `26 passed` with no failures or warnings.

- [ ] **Step 5: Commit**

```bash
git add backend/routers/upload.py backend/services/vision.py
git commit -m "feat: log exceptions with full traceback in upload router and vision service"
```

---

## What the output looks like at runtime

When the Ollama API is unreachable, the uvicorn terminal will now show:

```
ERROR:    routers.upload:Vision API call failed
Traceback (most recent call last):
  File ".../routers/upload.py", line 22, in upload_image
    raw = await vision_service.call_vision_api(image_bytes, PROMPT)
  File ".../services/vision.py", line 36, in call_vision_api
    response = await client.post(...)
httpx.ConnectError: [Errno 11001] getaddrinfo failed
ERROR:    services.vision:Ollama API request failed (url=https://..., model=minimax-m3)
Traceback (most recent call last):
  ...
httpx.ConnectError: [Errno 11001] getaddrinfo failed
```

Both loggers fire: `vision.py` logs when the exception first occurs (with the API URL and model name), and `upload.py` logs again as it converts the error into a 503 response.
