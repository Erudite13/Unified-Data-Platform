#!/usr/bin/env bash
# Create MinIO buckets required by UDP
# Run after docker compose is up: ./scripts/create-minio-buckets.sh
set -euo pipefail

MINIO_ALIAS=udplocal
MINIO_URL=http://localhost:9002
MINIO_USER=udpminio
MINIO_PASS=udpminiopass

echo "Configuring MinIO alias..."
mc alias set $MINIO_ALIAS $MINIO_URL $MINIO_USER $MINIO_PASS

BUCKETS=(udp-bronze udp-silver udp-gold udp-artifacts udp-checkpoints)

for bucket in "${BUCKETS[@]}"; do
  if mc ls "$MINIO_ALIAS/$bucket" &>/dev/null; then
    echo "  $bucket — already exists"
  else
    mc mb "$MINIO_ALIAS/$bucket"
    echo "  $bucket — created"
  fi
done

echo "Done. All MinIO buckets ready."
