from datetime import date as DateType
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, case

from db.database import get_session
from db import models
from schemas import (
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