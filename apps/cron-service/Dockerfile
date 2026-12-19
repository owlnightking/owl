FROM node:22-alpine AS deps
WORKDIR /app
ENV npm_config_registry=https://registry.npmmirror.com
RUN npm install -g pnpm@10.12.4
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/database/prisma packages/database/prisma
COPY apps/cron-service/package.json apps/cron-service/package.json
RUN pnpm install --frozen-lockfile --filter @owl/cron-service... \
  && pnpm --filter @owl/database exec prisma generate

FROM node:22-alpine AS build
WORKDIR /app
ENV npm_config_registry=https://registry.npmmirror.com
RUN sed -i 's#https\?://\(dl-cdn\|cdn\)\.alpinelinux\.org\(/alpine\)\?#https://mirrors.aliyun.com/alpine#g' /etc/apk/repositories \
  && npm install -g pnpm@10.12.4 \
  && apk add --no-cache openssl
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages ./packages
COPY --from=deps /app/apps/cron-service ./apps/cron-service
COPY . .
RUN pnpm --filter @owl/shared build
RUN pnpm --filter @owl/cron-service typecheck
RUN pnpm --filter @owl/cron-service build

FROM node:22-alpine AS runtime
WORKDIR /app
RUN sed -i 's#https\?://\(dl-cdn\|cdn\)\.alpinelinux\.org\(/alpine\)\?#https://mirrors.aliyun.com/alpine#g' /etc/apk/repositories \
  && npm_config_registry=https://registry.npmmirror.com npm install -g pnpm@10.12.4 \
  && apk add --no-cache openssl
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/cron-service ./apps/cron-service
CMD ["node", "apps/cron-service/dist/main.js"]