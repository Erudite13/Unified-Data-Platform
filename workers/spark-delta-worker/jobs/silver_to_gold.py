"""
Promote Silver → Gold by applying a SQL recipe or Python code snippet.

Args: orgId projectId datasetId recipeType sqlOrCode
  recipeType: "sql" | "python"
  sqlOrCode: URL-encoded SQL string or base64-encoded Python code
"""
import sys
import base64
from delta_utils import build_spark, silver_path, gold_path


def main():
    if len(sys.argv) < 6:
        print("Usage: silver_to_gold.py <orgId> <projectId> <datasetId> <recipeType> <sqlOrCode>")
        sys.exit(1)

    org_id = sys.argv[1]
    project_id = sys.argv[2]
    dataset_id = sys.argv[3]
    recipe_type = sys.argv[4]  # "sql" or "python"
    raw_code = sys.argv[5]

    spark = build_spark(f"silver-to-gold-{dataset_id[:8]}")

    s_path = silver_path(org_id, project_id, dataset_id)
    g_path = gold_path(org_id, project_id, dataset_id)

    print(f"Loading Silver from: {s_path}")
    df = spark.read.format("delta").load(s_path)
    df.createOrReplaceTempView("input")

    if recipe_type == "sql":
        sql = base64.b64decode(raw_code).decode("utf-8")
        print(f"Executing SQL recipe: {sql[:200]}...")
        result_df = spark.sql(sql)
    elif recipe_type == "python":
        code = base64.b64decode(raw_code).decode("utf-8")
        print(f"Executing Python recipe ({len(code)} chars)")
        local_vars = {"spark": spark, "df": df, "result_df": None}
        exec(code, {}, local_vars)  # noqa: S102
        result_df = local_vars.get("result_df") or local_vars.get("df")
        if result_df is None:
            raise ValueError("Python recipe must assign 'result_df'")
    else:
        raise ValueError(f"Unknown recipe type: {recipe_type}")

    row_count = result_df.count()
    print(f"Writing Gold Delta to: {g_path} ({row_count} rows)")

    (
        result_df.write.format("delta")
        .mode("overwrite")
        .option("overwriteSchema", "true")
        .save(g_path)
    )

    print(f"Done. Gold Delta written: {g_path}")
    spark.stop()


if __name__ == "__main__":
    main()
