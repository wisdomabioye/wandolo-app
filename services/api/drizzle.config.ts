import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// `db:generate` only diffs schema TS vs existing migration SQL and doesn't
// need a live connection. `db:migrate`, `db:push`, `db:studio` will fail at
// connect time if DATABASE_URL is unset — that's the clearer error path than
// failing the config load.
const url = process.env.DATABASE_URL ?? 'postgres://placeholder/placeholder';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dbCredentials: { url },
  verbose: true,
  strict: true,
});
