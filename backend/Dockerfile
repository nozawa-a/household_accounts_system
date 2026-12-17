FROM python:3.13-slim

WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    HOUSEHOLD_DB_PATH=/data/household.db \
    PORT=8000

COPY requirements.txt ./
RUN python -m pip install --no-cache-dir --disable-pip-version-check -r requirements.txt
COPY __init__.py access.py app.py database.py models.py records.py schema.sql summary.py ./backend/

VOLUME ["/data"]
CMD ["sh", "-c", ": \"${HOUSEHOLD_API_TOKEN:?HOUSEHOLD_API_TOKEN is required}\"; exec python -m uvicorn backend.app:app --host 0.0.0.0 --port \"$PORT\" --no-proxy-headers"]
