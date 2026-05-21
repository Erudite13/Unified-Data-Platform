FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/connector-service ./backend/connector-service
RUN corepack enable && pnpm install --filter @udp/connector-service... --prod=false
RUN pnpm --filter @udp/connector-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8082
COPY --from=deps /app /app
EXPOSE 8082
CMD ["pnpm", "--filter", "@udp/connector-service", "start"]
