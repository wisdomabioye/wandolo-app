// Postgres error helpers. postgres-js surfaces the SQLSTATE on the error's
// `cause.code`, so detection is a small shape-guard shared by every call site
// that turns a constraint violation into a friendly AppError (rather than a 500).

/** Unique-violation SQLSTATE — a duplicate key / racing insert. */
export const PG_UNIQUE_VIOLATION = '23505';

/** True when `err` is a Postgres unique-constraint violation. */
export function isUniqueViolation(err: unknown): boolean {
  return (err as { cause?: { code?: string } } | null)?.cause?.code === PG_UNIQUE_VIOLATION;
}
