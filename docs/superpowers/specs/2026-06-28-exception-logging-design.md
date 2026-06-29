# Backend Exception Logging — Design Spec

**Date:** 2026-06-28
**Project:** tide-tracker
**Scope:** Add `logging` to two backend files so exceptions print with full details during development

---

## Problem

`backend/routers/upload.py` has a bare `except Exception:` that converts vision API failures to a 503 with no terminal output. When the Ollama API is misconfigured or unreachable, there is no way to tell what actually failed without attaching a debugger.

`backend/services/vision.py` calls `response.raise_for_status()` with no surrounding logging, so HTTP-level errors (wrong URL, bad API key, model not found) propagate silently.

---

## Solution

Use Python's stdlib `logging` module. FastAPI/uvicorn initialises the logging system at startup; adding `logger = logging.getLogger(__name__)` in each file hooks into that system for free — no configuration, no new dependencies.

Replace silent exception handling with `logger.exception()`, which prints the exception message, type, and full traceback to the uvicorn console in one call.

---

## Changes

### `backend/routers/upload.py`

- Add `import logging` and `logger = logging.getLogger(__name__)` at the top.
- In the `except Exception:` block that wraps `call_vision_api`, add `logger.exception("Vision API call failed")` before raising the 503 HTTPException.

Before:
```python
try:
    raw = await vision_service.call_vision_api(image_bytes, PROMPT)
except Exception:
    raise HTTPException(status_code=503, detail={"error": "vision_unavailable"})
```

After:
```python
try:
    raw = await vision_service.call_vision_api(image_bytes, PROMPT)
except Exception:
    logger.exception("Vision API call failed")
    raise HTTPException(status_code=503, detail={"error": "vision_unavailable"})
```

### `backend/services/vision.py`

- Add `import logging` and `logger = logging.getLogger(__name__)` at the top.
- Wrap the `client.post()` + `raise_for_status()` block in a try/except that logs the exception before re-raising, so HTTP status codes and response bodies appear in the terminal.

Before:
```python
async with httpx.AsyncClient(timeout=60.0) as client:
    response = await client.post(f"{api_url}/chat", json=payload, headers=headers)
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"]
```

After:
```python
async with httpx.AsyncClient(timeout=60.0) as client:
    try:
        response = await client.post(f"{api_url}/chat", json=payload, headers=headers)
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"]
    except Exception:
        logger.exception("Ollama API request failed (url=%s, model=%s)", api_url, model)
        raise
```

The `raise` re-raises the original exception unchanged, so the caller's error handling is unaffected.

---

## Out of Scope

- `backend/services/extractor.py` — already wraps errors into `ParseError` with context; no silent swallowing.
- `backend/routers/data.py` — read-only queries; SQLAlchemy errors will surface naturally.
- Log level configuration — uvicorn's default (`INFO`) shows `logger.exception()` output; no change needed.
- Frontend error display — separate concern, out of scope.