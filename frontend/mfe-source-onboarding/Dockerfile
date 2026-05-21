FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY shared ./shared
COPY frontend/mfe-source-onboarding ./frontend/mfe-source-onboarding
RUN corepack enable && pnpm install --filter @udp/mfe-source-onboarding... --prod=false
EXPOSE 3001
CMD ["pnpm", "--filter", "@udp/mfe-source-onboarding", "dev"]
