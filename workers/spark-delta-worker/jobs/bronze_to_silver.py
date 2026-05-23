"""
Promote Bronze Delta → Silver Delta.
Transforms: drop duplicates, snake_case column names, cast nulls.

Args: orgId projectId datasetId
"""
import sys
import re
from delta_utils import build_spark, bronze_path, silver_path


def to_snake(name: str) -> str:
    s1 = re.sub(r"(.)([A-Z][a-z]+)", r"\1_\2", name)
    return re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", s1).lower().replace(" ", "_").replace("-", "_")


def main():
    if len(sys.argv) < 4:
        print("Usage: bronze_to_silver.py <orgId> <projectId> <datasetId>")
        sys.exit(1)

    org_id, project_id, dataset_id = sys.argv[1], sys.argv[2], sys.argv[3]

    spark = build_spark(f"bronze-to-silver-{dataset_id[:8]}")

    b_path = bronze_path(org_id, project_id, dataset_id)
    s_path = silver_path(org_id, project_id, dataset_id)

    print(f"Reading Bronze Delta from: {b_path}")
    df = spark.read.format("delta").load(b_path)

    # snake_case all column names
    for col in df.columns:
        snake = to_snake(col)
        if snake != col:
            df = df.withColumnRenamed(col, snake)

    # Drop duplicates
    before = df.count()
    df = df.dropDuplicates()
    after = df.count()
    print(f"Deduplication: {before} → {after} rows (removed {before - after})")

    print(f"Writing Silver Delta to: {s_path}")
    (
        df.write.format("delta")
        .mode("overwrite")
        .option("overwriteSchema", "true")
        .save(s_path)
    )

    print(f"Done. Silver Delta written: {s_path} ({after} rows)")
    spark.stop()


if __name__ == "__main__":
    main()
