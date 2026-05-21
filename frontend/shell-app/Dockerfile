FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/shell-app ./frontend/shell-app
RUN corepack enable && pnpm install --filter @udp/shell-app... --prod=false
EXPOSE 3000
CMD ["pnpm", "--filter", "@udp/shell-app", "dev"]
