# Unified Data Platform

Docker-first local MVP for a pre-ML Unified Data + AI Platform.

## Run

```bash
cp .env.example .env
pnpm install
docker compose -f infrastructure/docker-compose.yml up --build
```

## URLs

- Shell: http://localhost:3000
- API Gateway Swagger: http://localhost:8080/docs
- RabbitMQ: http://localhost:15672
- MinIO: http://localhost:9001
- Jupyter Kernel Gateway: http://localhost:8888

This phase intentionally excludes ML training, model registry, serving, evaluation, drift, AutoML, Prompt Studio, LLM evaluation, and model deployment.
