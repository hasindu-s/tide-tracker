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
                "content": prompt,
                "images": [image_b64],
            }
        ],
        "stream": False,
    }

    headers = {}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            response = await client.post(f"{api_url}/chat", json=payload, headers=headers)
            response.raise_for_status()
            return response.json()["message"]["content"]
        except Exception:
            logger.exception(
                "Ollama API request failed (url=%s, model=%s)", api_url, model
            )
            raise
