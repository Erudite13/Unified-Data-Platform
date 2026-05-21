FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/metadata-service ./backend/metadata-service
RUN corepack enable && pnpm install --filter @udp/metadata-service... --prod=false
RUN pnpm --filter @udp/metadata-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8085
COPY --from=deps /app /app
EXPOSE 8085
CMD ["pnpm", "--filter", "@udp/metadata-service", "start"]
