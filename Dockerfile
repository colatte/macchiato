FROM node:24-alpine AS base
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/review/package.json apps/review/
COPY packages/panel/package.json packages/panel/
COPY packages/widget/package.json packages/widget/

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# React, Preact e ícones já estão dentro do que foi montado; o servidor só precisa das dependências dele.
FROM base AS dependencies
RUN pnpm install --frozen-lockfile --prod --filter review

FROM node:24-alpine
LABEL org.opencontainers.image.source=https://github.com/colatte/macchiato
LABEL org.opencontainers.image.licenses=MIT
WORKDIR /app
ENV NODE_ENV=production MACCHIATO_DATA=/data
COPY --from=dependencies /app ./
COPY --from=build /app/packages/panel/paths.ts packages/panel/
COPY --from=build /app/packages/panel/dist packages/panel/dist
COPY --from=build /app/packages/widget/paths.ts packages/widget/
COPY --from=build /app/packages/widget/dist packages/widget/dist
COPY packages/widget/src packages/widget/src
COPY apps/review/src apps/review/src
RUN mkdir -m 700 /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 4300
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --start-interval=1s \
	CMD wget -q -O /dev/null http://127.0.0.1:4300/api/session
CMD ["node", "apps/review/src/main.ts"]
