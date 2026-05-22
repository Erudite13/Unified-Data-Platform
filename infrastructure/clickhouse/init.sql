CREATE DATABASE IF NOT EXISTS udp;

-- Gold layer: curated datasets served to BI layer
CREATE TABLE IF NOT EXISTS udp.gold_datasets (
  org_id       String,
  project_id   String,
  dataset_id   String,
  dataset_name String,
  row_data     String,
  ingested_at  DateTime DEFAULT now()
) ENGINE = MergeTree()
ORDER BY (org_id, project_id, dataset_id, ingested_at);

-- Flow run events for monitoring dashboard
CREATE TABLE IF NOT EXISTS udp.flow_run_events (
  org_id     String,
  flow_id    String,
  run_id     String,
  event_type String,
  details    String,
  occurred_at DateTime DEFAULT now()
) ENGINE = MergeTree()
ORDER BY (org_id, occurred_at);

-- SQL Warehouse query history
CREATE TABLE IF NOT EXISTS udp.query_history (
  org_id       String,
  user_id      String,
  project_id   String,
  query_sql    String,
  duration_ms  UInt64,
  row_count    UInt64,
  status       String,
  executed_at  DateTime DEFAULT now()
) ENGINE = MergeTree()
ORDER BY (org_id, executed_at);
