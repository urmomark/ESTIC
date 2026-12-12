# ESTIC.EE – Eesti otsing ja portaal (MVP)

Eesti veebi otsingumootor ja portaal: ESTICbot roomib .ee veebi, otsing näitab veebitulemusi koos vastuskastidega (entsüklopeedia, ilm, toiduhinnad, ettevõtted), avalehel on head uudised (ilma poliitikata), ilm ja päeva soodsaimad hinnad. Entsüklopeedia artiklid on allikaviidetega ja läbivad toimetaja ülevaatuse.

- Arhitektuur, andmemudel ja riskid: [docs/ARHITEKTUUR.md](docs/ARHITEKTUUR.md)
- **ESTFIRM.EE firmaotsing:** [docs/ESTFIRM.md](docs/ESTFIRM.md)
- **Paigaldus 7 serverile:** [docs/PAIGALDUS.md](docs/PAIGALDUS.md)
- **Õiguslik kontrollpunkt enne päris andmeid:** [docs/OIGUSLIK_KONTROLLPUNKT.md](docs/OIGUSLIK_KONTROLLPUNKT.md)

## Nõuded

- Node.js ≥ 20.9 (testitud 22)
- PostgreSQL 16 (või `docker compose up -d`)

## Seadistamine

```bash
npm install
cp .env.example .env            # muuda paroolid ja SITE_URL
docker compose up -d            # või kasuta olemasolevat PostgreSQL-i
npm run db:migrate              # loob tabelid
npm run db:seed                 # kategooriad + FIKTIIVSED näidisartiklid, -poed ja -uudisvoog
npm run db:admin                # loob administraatori (.env ADMIN_EMAIL / ADMIN_PASSWORD)
npm run dev                     # http://localhost:3000
```

Kohalikuks katsetamiseks demo-kasutajatega: `SEED_DEMO_USERS=true npm run db:seed` (toimetaja@demo.invalid / kasutaja@demo.invalid, parool `demo-parool-1234`). **Ära kasuta tootmises.**

### Näidisandmetega proovimine

```bash
# Roomik fiktiivse testveebi peal
npm run fixture &                                   # http://localhost:4010
CRAWL_ALLOW_LOCAL=true npm run crawl -- --seed http://localhost:4010/

# Ettevõtted, hinnad, uudised (fiktiivsed failid kaustas db/samples)
IMPORT_COMPANY_ROLES=jah npm run import:companies -- --file db/samples/ettevotted-fiktiivne.csv --source fiktiivsed-avaandmed.invalid --roles db/samples/esindajad-fiktiivne.csv
npm run prices:update -- --file naidispood-a=db/samples/hinnad-pood-a.csv --file naidispood-b=db/samples/hinnad-pood-b.csv
npm run news:update -- --file 1=db/samples/uudised-fiktiivne.xml
npm run weather:update                              # vajab ligipääsu api.met.no-le
```

## Tootmine

```bash
npm run build && npm run start      # port 3000, pane ette HTTPS pöördproksi (nginx/Caddy)
```

- `.env`: `COOKIE_SECURE=true`, õige `SITE_URL`, tugev andmebaasi parool. Saladused ainult keskkonnamuutujates.
- Pöördproksi taga: `TRUST_PROXY=true` (päringute piiramine loeb siis `X-Forwarded-For`).
- Mitme rakendusserveri korral lisa päringute piiramine ka proksisse (nt nginx `limit_req`), sest sisemine piiraja on protsessipõhine.

### Ajastatud tööd (cron, Europe/Tallinn)

```cron
*/15 * * * *  cd /srv/estic && npm run news:update
5 * * * *     cd /srv/estic && npm run weather:update
0 6 * * *     cd /srv/estic && npm run prices:update
30 3 * * *    cd /srv/estic && npm run db:backup
```

Algaadressid Common Crawlist: `npm run seed:commoncrawl -- --pages 50 --per-host 20` (või `--file urlid.txt`).

Roomik jookseb pidevalt eraldi teenusena (systemd), nt `npm run crawl -- --workers 8 --max 1000000`. Kogu .ee veeb on miljoneid lehti: selleks on vaja eraldi serverit (soovitus alguseks 8 vCPU, 32 GB RAM, 1 TB SSD) ning hiljem eraldi otsinguklastrit.

## Andmeallika lisamine

1. Kontrolli allika kasutustingimusi ja avaldamise õiguslikku alust (vt kontrollpunkti dokumenti).
2. **Haldus → Allikad, poed, uudisvood**: lisa allikas / pood / uudisvoog olekuga „lubatud“ ja kirjelda alus. Kinnitamata allikaid skriptid ei loe.
3. Veebisaidi roomimiseks: **Haldus → Roomik ja domeenid → Lisa algaadressid**. Ametlikele allikatele pane usaldus 3.
4. Toidupoe andmevoo formaat: `ean;nimi;kategooria;uhik;suurus;hind;uhikuhind;kampaania` (CSV, eraldaja `;`).

## Eemaldamine ja otsinguindeksi uuendamine

| Olukord | Tegevus | Tulemus |
|---|---|---|
| Vaidlustatud isikuinfo artiklis | Haldus → Artiklid → „peidetud otsingust“ | kaob otsingust ja sitemapist kohe, leht jääb kontrolliks |
| Artikkel tuleb avalikult maha võtta | „eemaldatud avalikust vaatest“ | 404 avalikult, versioonid alles |
| Õiguslik kustutusnõue | Admin: „Kustuta“ (kinnitus „KUSTUTA“) | artikkel ja kõik versioonid kustutatakse; auditisse jääb ainult fakt |
| Veebileht | Roomik → „Eemalda leht indeksist“ | tekst kustutatakse, URL-i enam ei loeta |
| Terve sait | domeen → „blokeeritud“ | kõik lehed eemaldatakse, roomik ei külasta |
| Ettevõte | Allikad → Ettevõtte nähtavus | peidetud või eemaldatud |
| Kasutaja konto | Kasutajad → „kustutatud“ | e-post ja nimi anonüümitakse, sessioonid lõpetatakse |

Otsinguindeks (`tsvector`) uueneb PostgreSQL-is automaatselt iga muudatusega; eraldi indekseerimist pole vaja.

## Varundus ja taastamine

```bash
npm run db:backup                                  # backups/estic-…dump, 14 viimast
pg_restore --clean --if-exists -d "$DATABASE_URL" backups/estic-AAAA-KK-PP-HHMM.dump
```

Kontrolli taastamist regulaarselt eraldi testandmebaasi peal. Hoia koopiat ka teises asukohas.

## Sõltuvuste uuendamine

```bash
npm outdated
npm audit
npm update && npm test && npm run build
```

Next.js-i suuremate versioonide puhul loe enne `node_modules/next/dist/docs` uuendusjuhendit.

## Testid

```bash
npm test          # ühik- ja integratsioonitestid (vajab andmebaasi)
npm run typecheck
```

## Failide struktuur

```
app/                 lehed (Next.js App Router)
  actions/           serveritoimingud: auth, ettepanekud, ülevaatus, teavitused, haldus
  haldus/            haldusvaated (toimetaja/admin)
  otsing/            ühine otsing vastuskastidega
  artikkel/[slug]/   artikkel, ajalugu, versioon, võrdlus, muutmine
components/          ühised komponendid
lib/                 andmebaas, autentimine, sisu puhastus, otsing, portaal
  crawler/           ESTICbot: robots.txt, lehe töötlus, järjekord
  weather/ news.ts   ilm ja uudised
db/migrations/       SQL-skeem
db/samples/          fiktiivsed näidisandmed
scripts/             migratsioon, seed, roomik, importijad, varundus
docs/                arhitektuur ja õiguslik kontrollpunkt
tests/               vitest
proxy.ts             CSP nonce ja turvapäised
```

## Teadaolevad piirangud

- Eesti keele tüvetuvastust pole (otsing kasutab sõna algusega vastet). Suurema indeksi jaoks on plaanis Vabamorf/Hunspell või OpenSearch.
- Päringute piiraja on protsessipõhine (mälus).
- Toiduhindade jaoks pole veel ühtegi päris poe andmevoogu – vaja on lepinguid või ametlikke API-sid.
- Riigi Ilmateenistuse XML-i parser on olemas, kuid vaikimisi kasutatakse MET Norway API-t; Ilmateenistuse andmevoo URL ja tingimused tuleb üle kontrollida.
- Common Crawli importija (`npm run seed:commoncrawl`) võtab ainult aadressid; elusa CDX API vastu pole seda veel proovitud.
- Arutelulehti pole (etapp 2); praegu käib arutelu muudatusettepanekute ja toimetaja märkuste kaudu.
- Õiguslikud tekstid (privaatsus, tingimused) on mustandid.
