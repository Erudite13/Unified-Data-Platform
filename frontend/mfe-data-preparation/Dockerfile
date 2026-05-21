FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-data-preparation ./frontend/mfe-data-preparation
RUN corepack enable && pnpm install --filter @udp/mfe-data-preparation... --prod=false
EXPOSE 3004
CMD ["pnpm", "--filter", "@udp/mfe-data-preparation", "dev"]
