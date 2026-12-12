# ESTIC paigaldus 7 serverile

## Rollid

| Server | Roll | Mida teeb | Soovituslik minimaalne võimsus |
|---|---|---|---|
| **LB1** | koormusjaotur | nginx, HTTPS (Let's Encrypt), päringute piiramine, ainus avalik server | 2 vCPU, 4 GB |
| **APP1** | veeb | Next.js (`estic-web`), ehitab uue versiooni | 4 vCPU, 8 GB |
| **APP2** | veeb | Next.js (`estic-web`) | 4 vCPU, 8 GB |
| **DB1** | andmebaas | PostgreSQL 16 põhiserver: indeks, artiklid, kõik andmed | 8 vCPU, 32 GB, 1–2 TB NVMe |
| **DB2** | varuandmebaas | PostgreSQL voogreplika (valmis üle võtma) + öised `pg_dump` koopiad | sama mis DB1 |
| **CRAWL1** | roomik | ESTICbot (`estic-crawler`) + ajastatud tööd: uudised, ilm, hinnad | 4 vCPU, 8 GB |
| **CRAWL2** | roomik | ESTICbot (`estic-crawler`) | 4 vCPU, 8 GB |

Kõik serverid on samas privaatvõrgus (näidis-aadressid `deploy/servers.example.env`). Avalik IP ja pordid 80/443 on ainult LB1-l. Andmebaas kuulab ainult privaatvõrgus ja ainult SSL-iga.

```
Internet ──HTTPS──► LB1 (nginx) ──► APP1 ┐
                                 └► APP2 ┴──► DB1 ──replikatsioon──► DB2 (+ varukoopiad)
                        CRAWL1, CRAWL2 ──────► DB1  (ühine järjekord, SKIP LOCKED)
```

## 1. Ettevalmistus (sinu arvutis)

```bash
git clone https://github.com/urmomark/ESTIC.git && cd ESTIC
cp deploy/servers.example.env deploy/servers.env    # pane päris privaat-IP-d
```

Kopeeri `deploy/` kaust igasse serverisse (või klooni repo) ja käivita rolli järgi:

```bash
sudo bash deploy/scripts/bootstrap.sh lb          # LB1
sudo bash deploy/scripts/bootstrap.sh app         # APP1, APP2
sudo bash deploy/scripts/bootstrap.sh db          # DB1
sudo bash deploy/scripts/bootstrap.sh db-replica  # DB2
sudo bash deploy/scripts/bootstrap.sh crawl       # CRAWL1, CRAWL2
```

## 2. Andmebaas (DB1)

```bash
sudo cp deploy/postgres/estic.conf /etc/postgresql/16/main/conf.d/
sudo -u postgres psql -c "CREATE ROLE estic LOGIN PASSWORD 'TUGEV_PAROOL';"
sudo -u postgres psql -c "CREATE DATABASE estic OWNER estic;"
sudo -u postgres psql -d estic -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
sudo -u postgres psql -c "CREATE ROLE replicator REPLICATION LOGIN PASSWORD 'TEINE_TUGEV_PAROOL';"
# lisa deploy/postgres/pg_hba.lines read faili /etc/postgresql/16/main/pg_hba.conf
sudo systemctl restart postgresql
```

## 3. Varuandmebaas (DB2)

```bash
sudo systemctl stop postgresql
sudo -u postgres rm -rf /var/lib/postgresql/16/main
sudo -u postgres pg_basebackup -h <DB1> -U replicator -D /var/lib/postgresql/16/main -R -X stream -P
sudo systemctl start postgresql
# Kontroll DB1-l: sudo -u postgres psql -c "select client_addr, state from pg_stat_replication;"
```

Öised varukoopiad: klooni repo `/srv/estic`, pane `.env` (DATABASE_URL võib osutada DB2 replikale), seejärel
`sudo cp deploy/systemd/estic-backup.* /etc/systemd/system/ && sudo systemctl enable --now estic-backup.timer`.
Hoia koopiat ka väljaspool serverikeskust (nt objektisalvestus).

**Kui DB1 kukub:** DB2-l `sudo -u postgres pg_ctlcluster 16 main promote`, muuda kõigi serverite `.env` failis `DATABASE_URL` DB2 aadressile ja taaskäivita teenused.

## 4. Rakendus (APP1, APP2, CRAWL1, CRAWL2)

```bash
sudo -u estic git clone https://github.com/urmomark/ESTIC.git /srv/estic
sudo cp deploy/env.production.example /srv/estic/.env && sudo nano /srv/estic/.env   # paroolid, võti
sudo chown estic:estic /srv/estic/.env && sudo chmod 600 /srv/estic/.env
```

`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (genereeri `openssl rand -base64 32`) peab olema **kõigis serverites sama**.

APP1-l esimesel korral:

```bash
cd /srv/estic && sudo -u estic npm ci && sudo -u estic npm run db:migrate && sudo -u estic npm run db:seed
sudo -u estic ADMIN_EMAIL=sinu@aadress ADMIN_PASSWORD='pikk-parool' npm run db:admin
```

Teenused:

```bash
# APP1, APP2
sudo cp deploy/systemd/estic-web.service /etc/systemd/system/ && sudo systemctl enable estic-web
# CRAWL1, CRAWL2
sudo cp deploy/systemd/estic-crawler.service /etc/systemd/system/ && sudo systemctl enable estic-crawler
# Ainult CRAWL1: ajastatud tööd
sudo cp deploy/systemd/estic-{news,weather,prices}.* /etc/systemd/system/
sudo systemctl enable --now estic-news.timer estic-weather.timer estic-prices.timer
```

Seejärel paigalda esimene versioon: `bash deploy/scripts/deploy.sh` (vajab sinu arvutist SSH-võtmega ligipääsu serveritele ning APP1-st APP2-le `rsync` ligipääsu kasutajana `estic`).

## 5. Koormusjaotur (LB1)

```bash
sudo cp deploy/nginx/estic-proxy.conf /etc/nginx/snippets/
sudo cp deploy/nginx/estic.conf /etc/nginx/sites-available/ && sudo ln -s ../sites-available/estic.conf /etc/nginx/sites-enabled/
# muuda upstream IP-d, siis:
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d estic.ee -d www.estic.ee
```

DNS: `estic.ee` ja `www.estic.ee` A-kirjed → LB1 avalik IP.

## 6. Roomimise käivitamine (pärast õiguslikku kontrollpunkti)

1. Käi läbi [OIGUSLIK_KONTROLLPUNKT.md](OIGUSLIK_KONTROLLPUNKT.md).
2. Pane CRAWL1 ja CRAWL2 `.env` faili `CRAWL_LEGAL_CONFIRMED=jah`.
3. Algaadressid Common Crawlist (CRAWL1):
   ```bash
   cd /srv/estic && sudo -u estic npm run seed:commoncrawl -- --pages 50 --per-host 20
   ```
   Lisa käsitsi ka olulised saidid (Haldus → Roomik ja domeenid), riigi saitidele usaldus 3.
4. `sudo systemctl start estic-crawler` mõlemas roomikuserveris. Jälgi: `journalctl -u estic-crawler -f` ja Haldus → Roomik.

**Mahu hinnang:** 2 roomikuserverit × 16 töölist, 5 s paus saidi kohta → mitukümmend tuhat lehte tunnis, sõltuvalt saitide arvust. Kogu .ee (~150 000 domeeni, miljonid lehed) esimene läbimine võtab nädalaid. Kui `web_pages` kasvab üle ~10–20 miljoni rea, on järgmine samm eraldi otsinguklaster (OpenSearch) – üks või kaks lisaserverit.

## Jälgimine

- `systemctl status estic-web estic-crawler`, `journalctl -u … -f`
- DB1: `select count(*), status from web_pages group by status;`
- Ketta täituvus DB1/DB2 (`df -h`) – indeks kasvab kiiresti.
- Varukoopiate taastamist proovi kord kuus eraldi andmebaasi peal.
