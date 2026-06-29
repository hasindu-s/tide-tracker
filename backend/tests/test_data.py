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