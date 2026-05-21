FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-storage-management ./frontend/mfe-storage-management
RUN corepack enable && pnpm install --filter @udp/mfe-storage-management... --prod=false
EXPOSE 3007
CMD ["pnpm", "--filter", "@udp/mfe-storage-management", "dev"]
