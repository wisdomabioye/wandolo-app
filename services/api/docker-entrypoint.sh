#!/bin/sh
# Container startup: bring the database to the right state, then serve.
# Runs at RUNTIME (not build) — that's the only point a real DATABASE_URL exists.
#
#   1. migrate  — always (idempotent; drizzle skips already-applied migrations)
#   2. seed     — when SEED_ON_START != "false" (idempotent upserts of content)
#   3. exec server — `exec` so node replaces this shell as PID 1 (clean signals)
#
# Multi-replica note: migrate/seed-on-boot is fine for a single instance (V1).
# With several replicas, move these to a one-off release/pre-deploy step so they
# run once instead of racing on every container.
set -e

echo "[entrypoint] applying migrations…"
node --import tsx src/db/migrate.cli.ts

if [ "${SEED_ON_START:-true}" != "false" ]; then
  echo "[entrypoint] seeding content (idempotent)…"
  node --import tsx src/db/seed/index.ts all
else
  echo "[entrypoint] SEED_ON_START=false — skipping seed"
fi

echo "[entrypoint] starting API server…"
exec node --import tsx src/index.ts
