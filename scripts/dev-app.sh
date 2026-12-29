#!/bin/sh
# Run by `pnpm dev` once the embedded Postgres is listening (DATABASE_URL is set for us).
set -e
npx drizzle-kit migrate
DATABASE_POOL_MAX=1 exec npx next dev --turbopack --hostname localhost --port 3417
