# syntax=docker/dockerfile:1

FROM rust:1-trixie AS builder

WORKDIR /app

# Abhängigkeiten vorab bauen und cachen
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo "fn main() {}" > src/main.rs \
    && cargo build --release --locked \
    && rm -rf src

# Eigentlichen Quellcode und statische Assets bauen
COPY src ./src
COPY static ./static
# Dummy-Build von kubstart verwerfen (unabhängig vom Cargo-Build-Layout) und neu bauen;
# touch stellt sicher, dass Cargo die kopierten Quellen als geändert erkennt.
RUN cargo clean --release -p kubstart \
    && touch src/main.rs \
    && cargo build --release --locked

FROM debian:trixie-slim AS runtime

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tzdata \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 10001 --create-home --shell /usr/sbin/nologin kubstart \
    && mkdir -p /data \
    && chown -R kubstart:kubstart /data

COPY --from=builder /app/target/release/kubstart /usr/local/bin/kubstart

ENV KUBSTART_HOST=0.0.0.0 \
    KUBSTART_PORT=8080 \
    KUBSTART_DATA_DIR=/data \
    RUST_LOG=kubstart=info,tower_http=info

EXPOSE 8080
VOLUME ["/data"]

USER 10001:10001

ENTRYPOINT ["/usr/local/bin/kubstart"]
