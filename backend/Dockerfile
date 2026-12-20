FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Mirror the local folder layout so storage root resolves to /srv/storage.
WORKDIR /srv/backend

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY frontend/public/editor-fonts /srv/frontend/public/editor-fonts

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
