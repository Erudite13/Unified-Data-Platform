FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-notebook-studio ./frontend/mfe-notebook-studio
RUN corepack enable && pnpm install --filter @udp/mfe-notebook-studio... --prod=false
EXPOSE 3006
CMD ["pnpm", "--filter", "@udp/mfe-notebook-studio", "dev"]
