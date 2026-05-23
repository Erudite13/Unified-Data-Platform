#!/usr/bin/env bash
# Bootstrap Kafka topics via docker compose exec
# Run after docker compose is up: ./scripts/create-kafka-topics.sh
set -euo pipefail

COMPOSE_FILE="$(cd "$(dirname "$0")/../infrastructure" && pwd)/docker-compose.yml"

echo "Creating Kafka topics..."
docker compose -f "$COMPOSE_FILE" exec kafka \
  kafka-topics --bootstrap-server localhost:9092 \
    --create --if-not-exists --topic udp.flow.runs --partitions 3 --replication-factor 1

docker compose -f "$COMPOSE_FILE" exec kafka \
  kafka-topics --bootstrap-server localhost:9092 \
    --create --if-not-exists --topic udp.compute.jobs --partitions 3 --replication-factor 1

docker compose -f "$COMPOSE_FILE" exec kafka \
  kafka-topics --bootstrap-server localhost:9092 \
    --create --if-not-exists --topic udp.delta.events --partitions 3 --replication-factor 1

docker compose -f "$COMPOSE_FILE" exec kafka \
  kafka-topics --bootstrap-server localhost:9092 \
    --create --if-not-exists --topic udp.ingestion --partitions 3 --replication-factor 1

docker compose -f "$COMPOSE_FILE" exec kafka \
  kafka-topics --bootstrap-server localhost:9092 \
    --create --if-not-exists --topic udp.dataset.events --partitions 3 --replication-factor 1

echo "Done."
