import { Pool, type PoolClient, type QueryResultRow } from "pg";

// Üks ühendusbassein protsessi kohta (ka Next.js arendusrežiimi kuumlaadimisel).
const globalForDb = globalThis as unknown as { esticPool?: Pool };

export const pool =
  globalForDb.esticPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX ?? 10),
  });
if (process.env.NODE_ENV !== "production") globalForDb.esticPool = pool;

type Executor = Pick<PoolClient, "query">;

/** Parameetritega päring. Ära kunagi liida kasutaja sisendit SQL-i stringi. */
export async function q<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
  db: Executor = pool,
): Promise<T[]> {
  const res = await db.query<T>(sql, params);
  return res.rows;
}

export async function one<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = [],
  db: Executor = pool,
): Promise<T | null> {
  const rows = await q<T>(sql, params, db);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
