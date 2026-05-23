"""
Profile a Delta table and output statistics as JSON to stdout.
Used by the profiling-worker to generate missing%, histograms, correlations.

Args: orgId projectId datasetId layer (bronze|silver|gold)
"""
import sys
import json
from delta_utils import build_spark, bronze_path, silver_path, gold_path


def main():
    if len(sys.argv) < 5:
        print("Usage: profiling_job.py <orgId> <projectId> <datasetId> <layer>")
        sys.exit(1)

    org_id, project_id, dataset_id, layer = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]

    path_fn = {"bronze": bronze_path, "silver": silver_path, "gold": gold_path}.get(layer, bronze_path)
    data_path = path_fn(org_id, project_id, dataset_id)

    spark = build_spark(f"profile-{dataset_id[:8]}")
    df = spark.read.format("delta").load(data_path)

    total = df.count()
    col_count = len(df.columns)

    missing_by_col = {}
    for col in df.columns:
        null_count = df.filter(df[col].isNull()).count()
        missing_by_col[col] = null_count

    # Basic numeric correlations (all numeric pairs, max 10)
    from pyspark.ml.stat import Correlation
    from pyspark.ml.feature import VectorAssembler
    from pyspark.sql.types import NumericType

    numeric_cols = [f.name for f in df.schema.fields if isinstance(f.dataType, NumericType)]
    correlations = []
    if len(numeric_cols) >= 2:
        try:
            assembler = VectorAssembler(inputCols=numeric_cols[:10], outputCol="_vec", handleInvalid="skip")
            vec_df = assembler.transform(df).select("_vec")
            corr_matrix = Correlation.corr(vec_df, "_vec").head()[0].toArray()
            for i in range(len(numeric_cols[:10])):
                for j in range(i + 1, len(numeric_cols[:10])):
                    correlations.append({
                        "left": numeric_cols[i],
                        "right": numeric_cols[j],
                        "value": float(corr_matrix[i][j]),
                    })
        except Exception as e:
            print(f"Correlation failed: {e}", file=sys.stderr)

    result = {
        "rowCount": total,
        "columnCount": col_count,
        "missingByColumn": missing_by_col,
        "correlations": sorted(correlations, key=lambda x: abs(x["value"]), reverse=True)[:20],
    }
    print(json.dumps(result))
    spark.stop()


if __name__ == "__main__":
    main()
