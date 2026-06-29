import pytest
from services.extractor import parse_extraction, ParseError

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
