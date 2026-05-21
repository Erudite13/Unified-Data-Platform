FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/recipe-execution-service ./backend/recipe-execution-service
RUN corepack enable && pnpm install --filter @udp/recipe-execution-service... --prod=false
RUN pnpm --filter @udp/recipe-execution-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8086
COPY --from=deps /app /app
EXPOSE 8086
CMD ["pnpm", "--filter", "@udp/recipe-execution-service", "start"]
