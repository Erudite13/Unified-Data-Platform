FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/storage-delivery-service ./backend/storage-delivery-service
RUN corepack enable && pnpm install --filter @udp/storage-delivery-service... --prod=false
RUN pnpm --filter @udp/storage-delivery-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8088
COPY --from=deps /app /app
EXPOSE 8088
CMD ["pnpm", "--filter", "@udp/storage-delivery-service", "start"]
