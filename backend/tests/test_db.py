from sqlalchemy import inspect


def test_tables_created(client):
    from db.database import Base
    from db.models import TradingDay, Transaction  # noqa: F401 - register models
    from sqlalchemy import create_engine

    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(engine)
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    assert "trading_days" in tables
    assert "transactions" in tables
