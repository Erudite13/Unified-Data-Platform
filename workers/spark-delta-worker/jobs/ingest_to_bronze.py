"""
Ingest raw CSV/JSON/Parquet file from Bronze raw/ prefix into a Delta table.

Args: orgId projectId datasetId [filename]
"""
import sys
import os
from delta import DeltaTable
from delta_utils import build_spark, raw_path, bronze_path


def main():
    if len(sys.argv) < 4:
        print("Usage: ingest_to_bronze.py <orgId> <projectId> <datasetId> [filename]")
        sys.exit(1)

    org_id = sys.argv[1]
    project_id = sys.argv[2]
    dataset_id = sys.argv[3]
    filename = sys.argv[4] if len(sys.argv) > 4 else ""

    spark = build_spark(f"ingest-to-bronze-{dataset_id[:8]}")

    raw = raw_path(org_id, project_id, dataset_id, filename)
    delta = bronze_path(org_id, project_id, dataset_id)

    print(f"Reading raw data from: {raw}")

    # Auto-detect format from file extension
    ext = (filename or "").split(".")[-1].lower()
    if ext == "parquet":
        df = spark.read.parquet(raw)
    elif ext == "json" or ext == "jsonl":
        df = spark.read.option("multiLine", "true").json(raw)
    else:
        # Default to CSV with header inference
        df = spark.read.option("header", "true").option("inferSchema", "true").csv(raw)

    row_count = df.count()
    print(f"Read {row_count} rows, writing Delta to: {delta}")

    (
        df.write.format("delta")
        .mode("overwrite")
        .option("overwriteSchema", "true")
        .save(delta)
    )

    print(f"Done. Bronze Delta table written: {delta} ({row_count} rows)")
    spark.stop()


if __name__ == "__main__":
    main()
