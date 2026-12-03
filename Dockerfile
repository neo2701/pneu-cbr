# Stage 1: Build React + Vite frontend
FROM node:22-alpine AS frontend-builder

WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build


# Stage 2: Python FastAPI runtime
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/
COPY ["pneumonia dataset (1).xlsx", "./"]
COPY data/case_base.json data/revise_cases.json ./data/
COPY --from=frontend-builder /build/static/dist ./static/dist

RUN useradd --create-home --uid 10001 appuser && \
    chown -R appuser:appuser /app/data /app/static

USER appuser

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

