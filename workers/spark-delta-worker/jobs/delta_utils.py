"""Shared SparkSession builder with Delta Lake + S3A (MinIO) config."""
import os
from pyspark.sql import SparkSession


def build_spark(app_name: str) -> SparkSession:
    minio_endpoint = os.getenv("MINIO_ENDPOINT", "http://minio:9000")
    minio_access = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
    minio_secret = os.getenv("MINIO_SECRET_KEY", "minioadmin")

    spark = (
        SparkSession.builder.appName(app_name)
        .config("spark.sql.extensions", "io.delta.sql.DeltaSparkSessionExtension")
        .config(
            "spark.sql.catalog.spark_catalog",
            "org.apache.spark.sql.delta.catalog.DeltaCatalog",
        )
        .config("spark.hadoop.fs.s3a.endpoint", minio_endpoint)
        .config("spark.hadoop.fs.s3a.access.key", minio_access)
        .config("spark.hadoop.fs.s3a.secret.key", minio_secret)
        .config("spark.hadoop.fs.s3a.path.style.access", "true")
        .config("spark.hadoop.fs.s3a.impl", "org.apache.hadoop.fs.s3a.S3AFileSystem")
        .config("spark.hadoop.fs.s3a.connection.ssl.enabled", "false")
        .getOrCreate()
    )
    spark.sparkContext.setLogLevel("WARN")
    return spark


def bronze_path(org_id: str, project_id: str, dataset_id: str) -> str:
    bucket = os.getenv("MINIO_BUCKET_BRONZE", "udp-bronze")
    return f"s3a://{bucket}/{org_id}/{project_id}/{dataset_id}/delta"


def silver_path(org_id: str, project_id: str, dataset_id: str) -> str:
    bucket = os.getenv("MINIO_BUCKET_SILVER", "udp-silver")
    return f"s3a://{bucket}/{org_id}/{project_id}/{dataset_id}"


def gold_path(org_id: str, project_id: str, dataset_id: str) -> str:
    bucket = os.getenv("MINIO_BUCKET_GOLD", "udp-gold")
    return f"s3a://{bucket}/{org_id}/{project_id}/{dataset_id}"


def raw_path(org_id: str, project_id: str, dataset_id: str, filename: str = "") -> str:
    bucket = os.getenv("MINIO_BUCKET_BRONZE", "udp-bronze")
    base = f"s3a://{bucket}/{org_id}/{project_id}/{dataset_id}/v1"
    return f"{base}/{filename}" if filename else base
