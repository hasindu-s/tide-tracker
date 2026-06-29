import pytest
from datetime import date
from pydantic import ValidationError
from schemas import (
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
