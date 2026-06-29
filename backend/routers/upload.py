import logging

from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session

from db.database import get_session
from db import models
from schemas import ExtractionPreview
import services.vision as vision_service
from services.extractor import parse_extraction, ParseError, PROMPT

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/upload")


@router.post("", response_model=ExtractionPreview)
async def upload_image(file: UploadFile = File(...)):
    """Call Ollama vision API, return extraction preview. Does NOT write to DB."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail={"error": "invalid_image"})

    image_bytes = await file.read()

    try:
        raw = await vision_service.call_vision_api(image_bytes, PROMPT)
    except Exception:
        logger.exception("Vision API call failed")
        raise HTTPException(status_code=503, detail={"error": "vision_unavailable"})

    try:
        result = parse_extraction(raw)
    except ParseError as exc:
        raise HTTPException(status_code=422, detail={"error": "parse_failed", "raw": exc.raw})

    return ExtractionPreview(
        date=result.date,
        buy_count=len(result.buys),
        sell_count=len(result.sells),
        buys=result.buys,
        sells=result.sells,
    )


@router.post("/confirm", status_code=201)
def confirm_upload(preview: ExtractionPreview, db: Session = Depends(get_session)):
    """Save a confirmed extraction preview to the database."""
    existing = db.query(models.TradingDay).filter_by(date=preview.date).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail={"error": "duplicate_date", "existing_date": str(preview.date)},
        )

    trading_day = models.TradingDay(date=preview.date)
    db.add(trading_day)
    db.flush()

    for item in preview.buys:
        db.add(models.Transaction(
            trading_day_id=trading_day.id,
            type="BUY",
            code=item.code,
            company=item.company,
            closing_price=item.closing_price,
            value_lkr=item.value_lkr,
        ))

    for item in preview.sells:
        db.add(models.Transaction(
            trading_day_id=trading_day.id,
            type="SELL",
            code=item.code,
            company=item.company,
            closing_price=item.closing_price,
            value_lkr=item.value_lkr,
        ))

    db.commit()
    return {"saved": True, "date": str(preview.date)}
