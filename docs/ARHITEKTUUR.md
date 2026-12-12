# ESTIC arhitektuur (MVP)

## Arhitektuuriotsus lühidalt

| Valik | Põhjus |
|---|---|
| **TypeScript + Next.js 16 (App Router)** | Üks keel kogu rakenduses; serveris renderdatud lehed on kiired, otsingumootoritele loetavad ja töötavad ilma JavaScriptita. Vormid on serveritoimingud (POST + Origin-kontroll). |
| **PostgreSQL 16** | Üks andmebaas kõigele: artiklid, versioonid, veebiindeks, hinnad, ilm. Täistekstiotsing (`tsvector` + GIN) ja kirjavigade talumine (`pg_trgm`) ilma eraldi otsinguserverita. |
| **`pg` + SQL-migratsioonid (ORM-ita)** | Läbipaistvad parameetritega päringud, mitte koodigeneraatorit. Migratsioonid kaustas `db/migrations`. |
| **argon2id paroolid, andmebaasipõhised sessioonid** | Küpsis on `HttpOnly`, `SameSite=Lax`, tootmises `Secure`; andmebaasi salvestatakse ainult tokeni SHA-256 räsi. |
| **Piiratud Markdown → puhastatud HTML** | Artikli sisu hoitakse struktureeritud tekstina; renderdamisel neutraliseeritakse toores HTML ja `sanitize-html` lubab ainult kindlaid silte. |
| **Eraldi tööprotsessid (skriptid)** | Roomik, ilma-, hinna- ja uudisteuuendus käivad cron'i või teenusena veebiserverist eraldi, nii et veebileht jääb kiireks. |

Eesti keele jaoks PostgreSQL-is tüvesõnastikku pole, seepärast kasutab otsing `simple` konfiguratsiooni prefiksvastega (`sõna:*`). Järgmine samm on Estonian Hunspell/Vabamorf sõnastik või eraldi otsingumootor (OpenSearch), kui indeks kasvab üle ~10 miljoni lehe.

## Skeem

```
           Brauser (mobiil / arvuti)
                    │ HTTPS (pöördproksi: nginx/Caddy, päringute piiramine)
                    ▼
        ┌──────────────────────────┐
        │ Next.js rakendus          │  proxy.ts: CSP nonce, turvapäised
        │  • portaal ja otsing      │  serveritoimingud: sisselogimine, ettepanekud,
        │  • entsüklopeedia         │  ülevaatus, teavitused, haldus
        │  • haldus (rollid)        │
        └────────────┬─────────────┘
                     │ parameetritega SQL
                     ▼
        ┌──────────────────────────┐
        │ PostgreSQL               │  articles, article_revisions, source_citations,
        │  tsvector + pg_trgm      │  edit_proposals, reports, audit_events, users,
        │                          │  web_domains, web_pages, companies, prices,
        └────────────▲─────────────┘  weather_*, news_*
                     │
   ┌─────────────────┼───────────────────────────────────────┐
   │ Tööprotsessid (cron / systemd)                          │
   │  npm run crawl          ESTICbot: .ee veeb, robots.txt  │
   │  npm run weather:update MET Norway / Ilmateenistus      │
   │  npm run prices:update  poodide ametlikud andmevood     │
   │  npm run news:update    meedia RSS (pealkiri + link)    │
   │  npm run import:companies  Äriregistri avaandmed        │
   └─────────────────────────────────────────────────────────┘
```

## Andmemudel (põhitabelid)

- **articles**: slug, pealkiri, sissejuhatus, sisu, staatus (mustand/avaldatud/arhiveeritud), `index_status` (indexed/hidden/removed), kehtiv versioon, avaldamise aeg, genereeritud `search_vector`.
- **article_revisions**: iga versioon on täielik hetktõmmis (pealkiri, sissejuhatus, sisu, viidete ja kategooriate koopia), versiooninumber, autor, toimetaja, kokkuvõte, staatus, `restored_from_version`. Diff arvutatakse kuvamisel.
- **source_citations**: kehtivad viited eraldi kirjetena (number, tekst, URL, vaatamise kuupäev).
- **edit_proposals**: ettepanek, põhjendus, olek (ootel / vajab täpsustust / kinnitatud / tagasi lükatud), toimetaja märkus, baasversioon (konfliktide märkamiseks).
- **reports**: artikkel/URL, põhjus, kirjeldus, **privaatne** kontakt (kustutatakse lahendamisel), olek.
- **users**: e-post (ainult sisselogimiseks), avalik kasutajanimi, parooli räsi, roll (kasutaja/toimetaja/admin), olek. Kustutamine = anonüümimine.
- **audit_events**: kes, mida, millal, millega; ilma paroolide, kontaktide ja IP-deta.
- **web_domains / web_pages**: roomiku järjekord ja indeks; domeeni olek (lubatud/ootel/blokeeritud), usaldustase 0–3, robots.txt vahemälu, viisakuspaus.
- **companies / company_roles**: avaandmetest; isikukoode, sünniaegu ja kodusid aadresse ei salvestata.
- **stores / products / prices**, **weather_locations / weather_forecasts**, **news_feeds / news_items**.
- **source_policies**: allikate lubatud/keelatud nimekiri ja omaniku importimise kinnitus.

## Otsingu järjestus

Veebitulemused: `ts_rank_cd × (1 + 0,5 × domeeni usaldus)`; ametlikud allikad (usaldus 3) tõusevad. Vastuskastid (ilm, hinnad, entsüklopeedia, ettevõtted) kuvatakse tulemuste kohal, kui päring neile vastab. Tulemusi ei filtreerita poliitika ega meeleolu järgi; ainult avalehe uudisvoog on piiratud igapäevateemadega.

## Riskid ja maandus

| Risk | Maandus |
|---|---|
| Isikuandmete või süüteoandmete avaldamine | Sisu kontroll (isikukood, e-post, +372 telefon blokeeritakse; tundlikud märksõnad märgitakse), ainult toimetaja avaldab, kiire eemaldus (peida/eemalda/kustuta jäädavalt), teavitusvorm igal lehel. |
| Roomik koormab või rikub saitide tingimusi | robots.txt, Crawl-delay, ≥5 s paus domeeni kohta, 429/503 korral aeglustus, sisselogimise lehed vahele, domeeni blokeerimine, kontrollpunkt `CRAWL_LEGAL_CONFIRMED`. |
| Autoriõigus (veebiindeks, uudised) | Indeksis hoitakse teksti otsinguks, kuvatakse ainult lühike lõik ja link; uudistest ainult pealkiri, voo kokkuvõte ja link. |
| Poodide hinnad ilma loata | Ainult ametlikud andmevood / lepingud; kinnitamata poodi ei loeta; veebilehti ei kraabita. |
| Vandalism | Kõik muudatused läbivad ülevaatuse; versioonid on taastatavad; auditilogi. |
| Konto ülevõtmine | argon2id, sisselogimise piiramine (10/15 min), sessiooni kehtivus 14 päeva, blokeerimisel sessioonid kustutatakse. |
| XSS / CSRF / SQL-süst | Puhastatud HTML + range CSP (nonce), serveritoimingute Origin-kontroll ja SameSite küpsis, ainult parameetritega päringud. |
| Koormus kasvab (kogu .ee veeb) | Roomik jookseb eraldi masinas mitme töölisega; suurel mahul eraldi otsinguklaster (OpenSearch) ja objektisalvestus tekstidele. |
