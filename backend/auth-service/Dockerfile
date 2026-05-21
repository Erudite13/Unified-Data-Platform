FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/auth-service ./backend/auth-service
RUN corepack enable && pnpm install --filter @udp/auth-service... --prod=false
RUN pnpm --filter @udp/auth-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8081
COPY --from=deps /app /app
EXPOSE 8081
CMD ["pnpm", "--filter", "@udp/auth-service", "start"]
