FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/notification-service ./backend/notification-service
RUN corepack enable && pnpm install --filter @udp/notification-service... --prod=false
RUN pnpm --filter @udp/notification-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8089
COPY --from=deps /app /app
EXPOSE 8089
CMD ["pnpm", "--filter", "@udp/notification-service", "start"]
