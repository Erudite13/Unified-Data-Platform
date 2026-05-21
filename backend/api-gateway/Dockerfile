FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/api-gateway ./backend/api-gateway
RUN corepack enable && pnpm install --filter @udp/api-gateway... --prod=false
RUN pnpm --filter @udp/api-gateway build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --from=deps /app /app
EXPOSE 8080
CMD ["pnpm", "--filter", "@udp/api-gateway", "start"]
