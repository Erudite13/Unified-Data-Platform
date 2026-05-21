FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/orchestration-service ./backend/orchestration-service
RUN corepack enable && pnpm install --filter @udp/orchestration-service... --prod=false
RUN pnpm --filter @udp/orchestration-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8084
COPY --from=deps /app /app
EXPOSE 8084
CMD ["pnpm", "--filter", "@udp/orchestration-service", "start"]
