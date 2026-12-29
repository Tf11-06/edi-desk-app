import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Any Postgres via DATABASE_URL. Locally, `pnpm dev` starts an embedded
// Postgres (PGlite) on a socket and sets DATABASE_URL for the app.
function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Run the app with `pnpm dev`, or point it at a Postgres database.");
  return drizzle(postgres(url, { prepare: false, max: Number(process.env.DATABASE_POOL_MAX ?? 10) }), { schema });
}

type Db = ReturnType<typeof connect>;
const globalForDb = globalThis as unknown as { db?: Db };

function instance(): Db {
  globalForDb.db ??= connect();
  return globalForDb.db;
}

/**
 * Connects on first use rather than at import, so `next build` (which imports
 * every route) works without a database configured.
 */
export const db = new Proxy({} as Db, {
  get(_, key) {
    const real = instance();
    const value = Reflect.get(real, key, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
