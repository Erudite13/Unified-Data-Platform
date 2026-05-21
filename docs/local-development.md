# Local Development

```bash
cp .env.example .env
pnpm install
docker compose -f infrastructure/docker-compose.yml up --build
```

Use API Gateway at `http://localhost:8080/docs` and shell app at `http://localhost:3000`.
