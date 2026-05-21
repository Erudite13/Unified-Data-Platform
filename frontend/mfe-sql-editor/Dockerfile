FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-sql-editor ./frontend/mfe-sql-editor
RUN corepack enable && pnpm install --filter @udp/mfe-sql-editor... --prod=false
EXPOSE 3005
CMD ["pnpm", "--filter", "@udp/mfe-sql-editor", "dev"]
