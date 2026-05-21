# Architecture

The platform is a local, Docker-first microservice system for pre-ML data workflows. RabbitMQ orchestrates dataset state transitions from ingestion through parsing, quality, normalization, profiling, recipes, notebooks, and storage delivery.

PostgreSQL stores metadata, ClickHouse stores analytical outputs, Elasticsearch supports search indexing, MinIO stores raw and intermediate files, Redis stores notebook sessions, and Jupyter Kernel Gateway backs notebook execution.
