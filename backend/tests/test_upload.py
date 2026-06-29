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
    with patch("services.vision.call_vision_api", new_callable=AsyncMock) as mock:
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
    with patch("services.vision.call_vision_api", new_callable=AsyncMock) as mock:
        mock.return_value = "this is not json"
        resp = client.post(
            "/api/upload",
            files={"file": ("test.png", io.BytesIO(b"fake-image-bytes"), "image/png")},
        )
    assert resp.status_code == 422
    assert resp.json()["detail"]["error"] == "parse_failed"


def test_upload_returns_503_on_api_failure(client):
    with patch("services.vision.call_vision_api", new_callable=AsyncMock) as mock:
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
