FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/notebook-execution-service ./backend/notebook-execution-service
RUN corepack enable && pnpm install --filter @udp/notebook-execution-service... --prod=false
RUN pnpm --filter @udp/notebook-execution-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8087
COPY --from=deps /app /app
EXPOSE 8087
CMD ["pnpm", "--filter", "@udp/notebook-execution-service", "start"]
