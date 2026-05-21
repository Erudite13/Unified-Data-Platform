FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/ingestion-service ./backend/ingestion-service
RUN corepack enable && pnpm install --filter @udp/ingestion-service... --prod=false
RUN pnpm --filter @udp/ingestion-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8083
COPY --from=deps /app /app
EXPOSE 8083
CMD ["pnpm", "--filter", "@udp/ingestion-service", "start"]
