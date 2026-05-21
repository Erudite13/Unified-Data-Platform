FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-dataset-explorer ./frontend/mfe-dataset-explorer
RUN corepack enable && pnpm install --filter @udp/mfe-dataset-explorer... --prod=false
EXPOSE 3002
CMD ["pnpm", "--filter", "@udp/mfe-dataset-explorer", "dev"]
