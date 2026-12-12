import { q } from "@/lib/db";
import { AdminNav } from "@/components/admin-nav";
import { fmtDate } from "@/components/ui";

export default async function Audit() {
  const rows = await q<{ id: string; created_at: Date; actor: string | null; action: string; target_type: string; target_id: string | null; details: unknown }>(
    `SELECT e.id::text, e.created_at, u.display_name AS actor, e.action, e.target_type, e.target_id, e.details
       FROM audit_events e LEFT JOIN users u ON u.id = e.actor_id ORDER BY e.created_at DESC LIMIT 300`);
  return (
    <>
      <h1>Auditilogi</h1>
      <AdminNav active="/haldus/audit" />
      <div className="table-wrap"><table>
        <thead><tr><th>Aeg</th><th>Tegija</th><th>Tegevus</th><th>Objekt</th><th>Detailid</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td className="small">{fmtDate(r.created_at, true)}</td><td>{r.actor ?? "süsteem"}</td><td>{r.action}</td>
            <td className="small">{r.target_type} {r.target_id}</td><td className="small"><code>{JSON.stringify(r.details)}</code></td></tr>))}
        </tbody></table></div>
    </>
  );
}
