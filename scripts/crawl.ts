/**
 * ESTICbot käivitus.
 *   npm run crawl -- --seed https://www.example.ee/ [--seed …] [--max 100] [--workers 4]
 *
 * ÕIGUSLIK KONTROLLPUNKT: päris veebi roomimine on lubatud ainult siis, kui omanik on
 * kinnitanud õigusliku aluse ja seadnud .env failis CRAWL_LEGAL_CONFIRMED=jah
 * (vt docs/OIGUSLIK_KONTROLLPUNKT.md). Testimiseks localhostil: CRAWL_ALLOW_LOCAL=true.
 */
import { pool } from "../lib/db";
import { configFromEnv, crawlOne, enqueue } from "../lib/crawler/crawler";

async function main() {
  const args = process.argv.slice(2);
  const seeds: string[] = [];
  let max = 100;
  let workers = 2;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--seed") seeds.push(args[++i]);
    else if (args[i] === "--max") max = Number(args[++i]);
    else if (args[i] === "--workers") workers = Math.max(1, Math.min(32, Number(args[++i])));
  }
  const cfg = configFromEnv();
  const onlyLocal = seeds.length > 0 && seeds.every((s) => /^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(s)) && cfg.allowLocal;
  if (process.env.CRAWL_LEGAL_CONFIRMED !== "jah" && !onlyLocal) {
    console.error("Peatatud: päris veebi roomimiseks peab omanik kinnitama õigusliku aluse (CRAWL_LEGAL_CONFIRMED=jah). Vt docs/OIGUSLIK_KONTROLLPUNKT.md");
    process.exit(2);
  }
  for (const s of seeds) console.log(`${(await enqueue(s, 0, cfg)) ? "+" : "="} ${s}`);
  let done = 0;
  let idle = 0;
  const worker = async () => {
    while (done < max) {
      const r = await crawlOne(cfg);
      if (!r) {
        if (++idle > 20 * workers) return; // järjekord tühi või kõik domeenid ootavad pausi
        await new Promise((res) => setTimeout(res, 500));
        continue;
      }
      idle = 0;
      done++;
      console.log(`[${done}] ${r.outcome}: ${r.url}`);
    }
  };
  await Promise.all(Array.from({ length: workers }, worker));
  console.log(`Valmis: ${done} lehte.`);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
