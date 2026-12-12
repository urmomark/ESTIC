import type { PoolClient } from "pg";
import { pool } from "./db";

/**
 * Halduri tegevuste auditilogi. details-sse EI kirjutata paroole, kontaktandmeid
 * ega IP-aadresse – ainult viited objektidele ja lühikesed põhjendused.
 */
export async function audit(
  actorId: number | string | null,
  action: string,
  targetType: string,
  targetId: string | number | null,
  details: Record<string, unknown> = {},
  db: Pick<PoolClient, "query"> = pool,
) {
  await db.query(
    `INSERT INTO audit_events (actor_id, action, target_type, target_id, details) VALUES ($1,$2,$3,$4,$5)`,
    [actorId, action, targetType, targetId == null ? null : String(targetId), JSON.stringify(details)],
  );
}
