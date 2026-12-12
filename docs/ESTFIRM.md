# ESTFIRM.EE – Eesti firmade otsing

Sama rakendus mis ESTIC; domeenil `estfirm.ee` on avaleheks firmaotsing (`proxy.ts` suunab `/` → `/ettevotted`, päis näitab ESTFIRM brändi). ESTICus on sama otsing aadressil `/ettevotted` ja firmad tulevad välja ka tavaotsingus.

## Kiireim käivitus ühes serveris (täna)

1. Pane estfirm.ee ja www.estfirm.ee A-kirjed serveri IP-le.
2. Serveris (Ubuntu 22/24, root):
   ```bash
   curl -fsSL https://raw.githubusercontent.com/urmomark/ESTIC/estfirm/deploy/scripts/install-single.sh -o install.sh
   sudo DOMAIN=estfirm.ee EMAIL=sinu@aadress.ee bash install.sh
   ```
3. Skript paigaldab PostgreSQL-i, Node.js-i, nginx-i ja HTTPS-i, ehitab rakenduse, laeb Äriregistri avaandmed ja seab need iga päev kell 05:00 uuenema (`systemctl list-timers`).

Hiljem saab sama rakenduse viia 7 serveri peale (docs/PAIGALDUS.md).

## Mis on firma lehel

| Plokk | Allikas | Uuendus |
|---|---|---|
| Nimi, kood, vorm, staatus, aadress, registreerimine | Äriregistri avaandmed – lihtandmed (CSV) | iga päev |
| KMKR, kapital, tegevusalad (EMTAK), veebileht | Äriregistri avaandmed – üldandmed (JSON) | iga päev |
| Juhatus ja esindajad | Äriregister – kaardile kantud isikud (JSON) | iga päev, lukk `IMPORT_COMPANY_ROLES=jah` |
| Osanikud (nimi ja osalus) | Äriregister – osanikud (JSON) | iga päev, sama lukk |
| Kommertspandid | Äriregister – kommertspandid (JSON) | iga päev |
| Müügitulu, kasum, varad, omakapital, töötajad | Äriregister – majandusaasta aruannete põhinäitajad (CSV) | kord kuus |
| Riiklikud maksud, tööjõumaksud, käive, töötajad kvartalis | EMTA avaandmed „Tasutud maksud, käive ja töötajate arv“ | kord kvartalis |
| Maksuvõlg | EMTA – allikas lepitakse kokku (vt allpool) | – |

Ei kuvata: isikukoode, sünniaegu, eraisikute aadresse, FIE-sid (vaikimisi), firma e-posti ja telefoni (väikefirmadel sageli isiklikud), tegelikke kasusaajaid.

## Igapäevane uuendus (CRAWL1, systemd taimer või cron)

```bash
# 1. Lae alla ja paki lahti (https://avaandmed.ariregister.rik.ee/et/avaandmete-allalaadimine)
# 2. Impordi
npm run import:companies -- --file ettevotja_rekvisiidid__lihtandmed.csv --source avaandmed.ariregister.rik.ee
npm run import:ariregister -- yldandmed ettevotja_rekvisiidid__yldandmed.json
npm run import:ariregister -- pandid ettevotja_rekvisiidid__kommertspandid.json
IMPORT_COMPANY_ROLES=jah npm run import:ariregister -- isikud ettevotja_rekvisiidid__kaardile_kantud_isikud.json
IMPORT_COMPANY_ROLES=jah npm run import:ariregister -- osanikud ettevotja_rekvisiidid__osanikud.json
# kord kuus
npm run import:ariregister -- aruanded 1.aruannete_yldandmed_….csv 4.2025_aruannete_elemendid_….csv
# kord kvartalis
npm run import:emta -- maksud tasutud_maksud_kaesolev_aasta.csv
```

**Enne esimest päris importi** käivita iga failiga `--naita`, et näha välja­nimesid. Importijad tunnevad ära levinud nimed, aga formaat võib muutuda. 100 000 firma import võtab ~4 sekundit.

## Maksuvõlad

EMTA avaandmete lehel on hulgifailina ainult „tasutud maksud, käive ja töötajad“. Maksuvõlad on EMTA avalikus päringus. Kui esmaspäeval sõlmitav API-leping annab maksuvõlad või registriandmed masinloetavalt, lisame vastava allika (`scripts/import-emta.ts volad` võtab juba CSV-d kujul `registrikood;volg;vaidlustatud;ajatatud`).

## API leping (esmaspäev)

Kui leping on sõlmitud, on vaja: API dokumentatsiooni (REST/SOAP/X-tee), testkeskkonna aadressi ja kasutajatunnuseid, päringute limiite ning tingimusi andmete avaldamise kohta. Kasutajatunnused lähevad ainult serveri `.env` faili. Siis saab:
- firma lehe avamisel värskendada andmed otse API-st (vahemälu nt 24 h);
- lisada andmed, mida avaandmetes pole (nt maksuvõlad, kui leping neid hõlmab).
