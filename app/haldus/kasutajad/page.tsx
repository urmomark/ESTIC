import { q } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AdminNav } from "@/components/admin-nav";
import { Flash, fmtDate, type SP } from "@/components/ui";
import { userAction } from "@/app/actions/admin";

export default async function Users({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  await requireUser("admin", "/haldus/kasutajad");
  const users = await q<{ id: string; display_name: string; email: string; role: string; status: string; created_at: Date; last_login_at: Date | null }>(
    `SELECT id::text, display_name, email, role, status, created_at, last_login_at FROM users ORDER BY created_at DESC LIMIT 500`);
  return (
    <>
      <h1>Kasutajad ja õigused</h1>
      <AdminNav active="/haldus/kasutajad" />
      <Flash sp={sp} />
      <p className="small muted">Kustutamine anonüümib konto: muudatuste ajalugu säilib, e-post ja nimi eemaldatakse.</p>
      <div className="table-wrap"><table>
        <thead><tr><th>Kasutaja</th><th>E-post</th><th>Loodud / viimati</th><th>Roll ja olek</th></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id}><td>{u.display_name}</td><td className="small">{u.email}</td><td className="small">{fmtDate(u.created_at)} / {fmtDate(u.last_login_at)}</td>
            <td><form action={userAction} className="row"><input type="hidden" name="id" value={u.id} />
              <select name="role" defaultValue={u.role} aria-label="Roll"><option>kasutaja</option><option>toimetaja</option><option>admin</option></select>
              <select name="status" defaultValue={u.status} aria-label="Olek"><option>aktiivne</option><option>blokeeritud</option><option>kustutatud</option></select>
              <button type="submit" className="secondary small">Salvesta</button></form></td></tr>))}
        </tbody></table></div>
    </>
  );
}
