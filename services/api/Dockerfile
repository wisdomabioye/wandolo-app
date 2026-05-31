# syntax=docker/dockerfile:1
#
# @wandolo/api container (P-01). Build context is the REPO ROOT:
#   docker build -f services/api/Dockerfile -t wandolo-api .
#
# Runtime model (decided 2026-05-31): the api runs via `tsx`, NOT compiled JS.
# The workspace deps (@wandolo/shared|config|tokens) export TS source with no
# build step (they MUST stay source-consumable for mobile/Metro), so a plain
# `node dist/index.js` can't resolve them. Running via tsx matches how dev + all
# CLIs (seed, content, jobs) already run. esbuild-bundle → distroless is a clean
# post-V1 optimization (see open_issues / project_v1_scope_reassessment memory).

# ---- base: Node 22 (LTS) + pnpm via corepack ----
FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm" PATH="/pnpm:$PATH"
RUN corepack enable
WORKDIR /repo

# ---- deps: install the api's workspace closure (cached on manifests) ----
FROM base AS deps
# Copy only manifests first so the install layer caches until a dependency changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/config/package.json ./packages/config/
COPY tools/eslint-config/package.json ./tools/eslint-config/
COPY tools/typescript-config/package.json ./tools/typescript-config/
COPY services/api/package.json ./services/api/
# Production deps only (+ tsx, which is a runtime dependency). Skips the dev
# toolchain (vitest, eslint, drizzle-kit, typescript) → much smaller image.
RUN pnpm install --prod --frozen-lockfile --filter @wandolo/api...

# ---- runtime ----
FROM deps AS runtime
ENV NODE_ENV=production \
    PORT=4000
# Source for the api + the workspace packages it imports (consumed as TS via tsx).
COPY packages/shared ./packages/shared
COPY packages/config ./packages/config
COPY services/api ./services/api
WORKDIR /repo/services/api
EXPOSE 4000
# Self-provisioning startup: migrate → (optional) seed → serve. The entrypoint
# `exec`s node so it ends up PID 1 (clean SIGTERM/graceful shutdown). Set
# SEED_ON_START=false to skip seeding (e.g. once content is loaded, or when a
# separate release step owns it).
ENTRYPOINT ["sh", "docker-entrypoint.sh"]
