FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-pipeline-builder ./frontend/mfe-pipeline-builder
RUN corepack enable && pnpm install --filter @udp/mfe-pipeline-builder... --prod=false
EXPOSE 3003
CMD ["pnpm", "--filter", "@udp/mfe-pipeline-builder", "dev"]
