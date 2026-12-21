FROM node:26-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
# Pre-activate the same pnpm as package.json "packageManager" so runtime stages
# (which don't copy the monorepo package.json) still have pnpm on PATH.
# Node 26+ images no longer bundle Corepack — install it via npm first.
RUN npm install -g corepack@0.36.0 \
  && corepack enable \
  && corepack prepare pnpm@12.25.1 --activate

FROM base AS build
COPY . /usr/src/app
WORKDIR /usr/src/app

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm --filter "@total-report/core-schema" run build
RUN pnpm --filter "@total-report/core-contract" run build
RUN pnpm --filter "@total-report/widget-plugin-api" run build
RUN pnpm --filter "@total-report/widget-plugin-build" run build
RUN pnpm --filter "@total-report/plugin-*" run build
RUN pnpm --filter "@total-report/core-service" run build
RUN pnpm --filter "@total-report/core-schema-migrator" run build
RUN pnpm --filter "@total-report/widget-worker" run build
RUN pnpm deploy --filter=@total-report/core-schema-migrator --prod /prod/total-report-core-schema-migrator
RUN pnpm deploy --filter=@total-report/core-service --prod /prod/total-report-core-service
RUN pnpm deploy --filter=@total-report/widget-worker --prod /prod/total-report-widget-worker
RUN mkdir -p /prod/plugins-default && cp plugins/*/release/*.zip /prod/plugins-default/

FROM base AS total-report-core-schema-migrator

COPY --from=build /prod/total-report-core-schema-migrator /prod/total-report-core-schema-migrator
WORKDIR /prod/total-report-core-schema-migrator
CMD [ "sh", "-c", "./node_modules/.bin/drizzle-kit migrate --config=./dist/drizzle.config.js && node ./dist/seed.js" ]

FROM base AS total-report-core-service

COPY --from=build /prod/total-report-core-service /prod/total-report-core-service
WORKDIR /prod/total-report-core-service
HEALTHCHECK --interval=2s --timeout=1s --start-period=2s CMD ["node", "./dist/healthcheck.js"]
CMD [ "node", "./dist/index.js" ]

FROM base AS total-report-widget-worker

COPY --from=build /prod/total-report-widget-worker /prod/total-report-widget-worker
COPY --from=build /prod/plugins-default /prod/plugins-default
ENV PLUGINS_DEFAULT_DIR=/prod/plugins-default
WORKDIR /prod/total-report-widget-worker
HEALTHCHECK --interval=2s --timeout=1s --start-period=2s CMD ["node", "./dist/healthcheck.js"]
CMD [ "node", "./dist/index.js" ]
