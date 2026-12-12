import { hash } from "@node-rs/argon2";
import { pool } from "../lib/db";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const pw = process.env.ADMIN_PASSWORD ?? "";
  if (!email || pw.length < 12 || pw === "muuda-see-pikk-parool") {
    console.error("Määra .env failis ADMIN_EMAIL ja vähemalt 12-märgiline ADMIN_PASSWORD (mitte näidisväärtus).");
    process.exit(1);
  }
  const res = await pool.query(
    `INSERT INTO users (email, display_name, password_hash, role) VALUES ($1,'Haldur',$2,'admin')
     ON CONFLICT (email) DO UPDATE SET role='admin', status='aktiivne', password_hash=EXCLUDED.password_hash RETURNING id`,
    [email, await hash(pw)],
  );
  await pool.query(`INSERT INTO audit_events (actor_id, action, target_type, target_id) VALUES (NULL,'kasutaja.admin_loodud_kasurealt','kasutaja',$1)`, [String(res.rows[0].id)]);
  console.log("Administraator on loodud/uuendatud. Eemalda ADMIN_PASSWORD .env failist pärast esimest sisselogimist.");
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
