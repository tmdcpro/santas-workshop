FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/src

WORKDIR /app

# Create non-root user for hardened execution
RUN useradd --create-home --shell /bin/bash workshop

COPY pyproject.toml README.md ./
COPY src/ ./src/
COPY pods/ ./pods/
COPY skills/ ./skills/

RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir . && \
    mkdir -p /data/identity /data/snapshots && \
    chown -R workshop:workshop /app /data

USER workshop

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/sleigh-meter')" || exit 1

CMD ["python3", "-m", "workshop.cli", "serve", "--host", "0.0.0.0", "--port", "8000", "--db", "/data/workshop.db"]
