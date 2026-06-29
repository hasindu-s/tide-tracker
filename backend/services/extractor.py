import json
import re

from schemas import ExtractionResult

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
