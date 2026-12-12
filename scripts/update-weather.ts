/**
 * Ilmaprognooside uuendus (käivita nt iga tund cron'iga):  npm run weather:update
 * Allikas: MET Norway (CC BY 4.0). Lisaks Riigi Ilmateenistuse XML, kui WEATHER_ILMATEENISTUS_URL on määratud.
 */
import { pool } from "../lib/db";
import { fetchMetNo } from "../lib/weather/providers";

const LOCATIONS = [
  ["tallinn", "Tallinn", 59.437, 24.7536], ["tartu", "Tartu", 58.378, 26.729], ["parnu", "Pärnu", 58.3859, 24.4971],
  ["narva", "Narva", 59.3772, 28.1903], ["kuressaare", "Kuressaare", 58.2528, 22.4869], ["viljandi", "Viljandi", 58.3639, 25.59],
  ["rakvere", "Rakvere", 59.3464, 26.3558], ["haapsalu", "Haapsalu", 58.9431, 23.5414], ["voru", "Võru", 57.8339, 27.0194],
  ["johvi", "Jõhvi", 59.3592, 27.4211], ["paide", "Paide", 58.8856, 25.5572], ["kardla", "Kärdla", 58.9978, 22.7492],
] as const;

async function main() {
  const ua = `ESTIC/0.1 ${process.env.SITE_URL ?? "https://estic.ee"}`;
  for (const [slug, name, lat, lon] of LOCATIONS) {
    const loc = await pool.query(
      `INSERT INTO weather_locations (slug, name, lat, lon) VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name RETURNING id`,
      [slug, name, lat, lon]);
    try {
      const pts = await fetchMetNo(lat, lon, ua);
      await pool.query(`DELETE FROM weather_forecasts WHERE location_id=$1 AND provider='metno'`, [loc.rows[0].id]);
      for (const p of pts)
        await pool.query(
          `INSERT INTO weather_forecasts (location_id, provider, valid_from, temp_c, wind_ms, precip_mm, symbol) VALUES ($1,'metno',$2,$3,$4,$5,$6)`,
          [loc.rows[0].id, p.validFrom, p.tempC, p.windMs, p.precipMm, p.symbol]);
      console.log(`✓ ${name}: ${pts.length} punkti`);
    } catch (e) {
      console.error(`✗ ${name}: ${(e as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 500)); // viisakus
  }
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
