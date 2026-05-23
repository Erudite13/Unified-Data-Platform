#!/bin/sh
# Bootstrap Kafka topics for UDP
# Usage: docker compose exec kafka /bin/sh /tmp/topics.sh

BOOTSTRAP=localhost:9092

create_topic() {
  kafka-topics --bootstrap-server $BOOTSTRAP \
    --create --if-not-exists \
    --topic "$1" \
    --partitions "${2:-3}" \
    --replication-factor 1
}

create_topic "udp.flow.runs"       3
create_topic "udp.compute.jobs"    3
create_topic "udp.delta.events"    3
create_topic "udp.ingestion"       3
create_topic "udp.dataset.events"  3

echo "Kafka topics created."
