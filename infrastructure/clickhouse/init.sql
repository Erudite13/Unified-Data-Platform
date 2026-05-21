CREATE DATABASE IF NOT EXISTS udp;
CREATE TABLE IF NOT EXISTS udp.curated_datasets (dataset_id String, payload String, published_at DateTime DEFAULT now()) ENGINE = MergeTree ORDER BY dataset_id;
