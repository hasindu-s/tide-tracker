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
