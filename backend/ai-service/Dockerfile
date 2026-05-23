FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/ai-service ./backend/ai-service
RUN corepack enable && pnpm install --filter @udp/ai-service... --prod=false
RUN pnpm --filter @udp/ai-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8098
COPY --from=deps /app /app
EXPOSE 8098
CMD ["pnpm", "--filter", "@udp/ai-service", "start"]
