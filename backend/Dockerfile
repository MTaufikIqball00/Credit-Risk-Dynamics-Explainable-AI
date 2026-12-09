FROM rust:1.80-slim AS builder
WORKDIR /app
RUN apt-get update && apt-get install -y pkg-config libssl-dev && rm -rf /var/lib/apt/lists/*
COPY backend/Cargo.toml backend/Cargo.lock ./backend/
COPY backend/src ./backend/src
COPY backend/migrations ./backend/migrations
COPY backend/tests ./backend/tests
RUN cargo build --release --manifest-path backend/Cargo.toml

FROM debian:bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates libssl3 curl libgomp1 python3 python3-venv python3-pip \
    && rm -rf /var/lib/apt/lists/*
COPY --from=builder /app/backend/target/release/credit-risk-backend /usr/local/bin/credit-risk-backend
COPY ml_service/requirements.txt /app/ml_service/requirements.txt
RUN python3 -m venv /opt/qa-venv \
    && /opt/qa-venv/bin/pip install --no-cache-dir --upgrade pip \
    && /opt/qa-venv/bin/pip install --no-cache-dir -r /app/ml_service/requirements.txt
COPY ml_service/app /app/ml_service/app
COPY ml_service/tests/qa_oracles.py /app/ml_service/tests/qa_oracles.py
COPY backend/migrations /app/backend/migrations
RUN mkdir -p /app/data /app/artifacts
ENV HOST=0.0.0.0
ENV PORT=8240
ENV DATABASE_URL=sqlite:///app/data/credit_risk.db?mode=rwc
ENV ML_SERVICE_URL=http://ml_service:8241
ENV QA_PYTHON_BIN=/opt/qa-venv/bin/python
ENV PATH="/opt/qa-venv/bin:$PATH"
EXPOSE 8240
CMD ["credit-risk-backend"]
