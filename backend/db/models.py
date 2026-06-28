from sqlalchemy import Column, Integer, String, Float, Date, DateTime, ForeignKey, func
from sqlalchemy.orm import relationship
from .database import Base


class TradingDay(Base):
    __tablename__ = "trading_days"

    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(Date, unique=True, nullable=False)
    uploaded_at = Column(DateTime, server_default=func.now(), nullable=False)

    transactions = relationship(
        "Transaction", back_populates="trading_day", cascade="all, delete-orphan"
    )


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    trading_day_id = Column(Integer, ForeignKey("trading_days.id"), nullable=False)
    type = Column(String(4), nullable=False)  # 'BUY' or 'SELL'
    code = Column(String(20), nullable=False)
    company = Column(String(200), nullable=False)
    closing_price = Column(Float, nullable=False)
    value_lkr = Column(Float, nullable=False)

    trading_day = relationship("TradingDay", back_populates="transactions")
