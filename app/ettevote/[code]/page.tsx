import Link from "next/link";
import { notFound } from "next/navigation";
import { one, q } from "@/lib/db";
import { fmtDate } from "@/components/ui";

export default async function Company({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^\d{8}$/.test(code)) notFound();
  const c = await one<{ id: string; name: string; registry_code: string; legal_form: string | null; status: string | null; address: string | null; founded_on: Date | null; activity: string | null; source: string; source_updated_on: Date | null }>(
    `SELECT id::text, name, registry_code, legal_form, status, address, founded_on, activity, source, source_updated_on FROM companies WHERE registry_code=$1 AND index_status <> 'removed'`, [code]);
  if (!c) notFound();
  const roles = await q<{ person_name: string; role: string; start_date: Date | null }>(
    `SELECT person_name, role, start_date FROM company_roles WHERE company_id=$1 AND NOT hidden ORDER BY role, person_name`, [c.id]);
  return (
    <>
      <h1>{c.name}</h1>
      <table><tbody>
        <tr><th>Registrikood</th><td>{c.registry_code}</td></tr>
        <tr><th>Õiguslik vorm</th><td>{c.legal_form ?? "–"}</td></tr>
        <tr><th>Staatus</th><td>{c.status ?? "–"}</td></tr>
        <tr><th>Aadress</th><td>{c.address ?? "–"}</td></tr>
        <tr><th>Registreeritud</th><td>{fmtDate(c.founded_on)}</td></tr>
        <tr><th>Tegevusala</th><td>{c.activity ?? "–"}</td></tr>
      </tbody></table>
      {roles.length > 0 && (
        <>
          <h2>Juhatus ja esindajad</h2>
          <ul>{roles.map((r) => <li key={r.person_name + r.role}>{r.person_name} – {r.role}{r.start_date && <span className="muted small"> (alates {fmtDate(r.start_date)})</span>}</li>)}</ul>
        </>
      )}
      <p className="small muted">Allikas: {c.source}, seisuga {fmtDate(c.source_updated_on)}. Ametlikud ja ajakohased andmed: e-äriregister. <Link href={`/teata?url=${encodeURIComponent(`/ettevote/${code}`)}&tuup=ettevote`}>Teata veast</Link>.</p>
    </>
  );
}
