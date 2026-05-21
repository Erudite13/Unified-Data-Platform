FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-monitoring ./frontend/mfe-monitoring
RUN corepack enable && pnpm install --filter @udp/mfe-monitoring... --prod=false
EXPOSE 3008
CMD ["pnpm", "--filter", "@udp/mfe-monitoring", "dev"]
