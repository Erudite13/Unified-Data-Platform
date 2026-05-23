FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY backend/project-service ./backend/project-service
RUN corepack enable && pnpm install --filter @udp/project-service... --prod=false
RUN pnpm --filter @udp/project-service build
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8090
COPY --from=deps /app /app
EXPOSE 8090
CMD ["pnpm", "--filter", "@udp/project-service", "start"]
