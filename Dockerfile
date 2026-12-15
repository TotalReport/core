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
RUN pnpm --filter "@total-report/core-service" run build
RUN pnpm --filter "@total-report/core-schema-migrator" run build
# RUN pnpm run -r build
RUN pnpm deploy --filter=core-schema-migrator --prod /prod/total-report-core-schema-migrator
RUN pnpm deploy --filter=core-service --prod /prod/total-report-core-service

FROM base AS total-report-core-schema-migrator

COPY --from=build /prod/total-report-core-schema-migrator /prod/total-report-core-schema-migrator
WORKDIR /prod/total-report-core-schema-migrator
CMD [ "pnpm", "migrate" ]

FROM base AS total-report-core-service

COPY --from=build /prod/total-report-core-service /prod/total-report-core-service
WORKDIR /prod/total-report-core-service
HEALTHCHECK --interval=10s --timeout=1s --start-period=5s CMD ["node", "./dist/healthcheck.js"]
CMD [ "pnpm", "start" ]
