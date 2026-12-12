#!/usr/bin/env bash
# ESTFIRM.EE (ja ESTIC) paigaldus ÜHELE serverile – kiireim viis täna üles saada.
# Ubuntu 22.04/24.04, käivita root'ina:
#   curl -fsSL https://raw.githubusercontent.com/urmomark/ESTIC/estfirm/deploy/scripts/install-single.sh -o install.sh
#   sudo DOMAIN=estfirm.ee EMAIL=sinu@aadress.ee bash install.sh
# Eeldus: domeeni A-kirje osutab juba selle serveri IP-le (muidu HTTPS-sertifikaat ei tule).
set -euo pipefail
DOMAIN="${DOMAIN:?Määra DOMAIN=estfirm.ee}"
EMAIL="${EMAIL:?Määra EMAIL=... (HTTPS-sertifikaadi teavitused)}"
BRANCH="${BRANCH:-estfirm}"
APP=/srv/estic

echo "== 1/7 Paketid"
apt-get update -q
apt-get install -y -q curl git unzip nginx certbot python3-certbot-nginx ufw postgresql postgresql-contrib
if ! command -v node >/dev/null || [[ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y -q nodejs
fi

echo "== 2/7 Tulemüür"
ufw allow OpenSSH; ufw allow 80/tcp; ufw allow 443/tcp; ufw --force enable

echo "== 3/7 Andmebaas"
DBPASS_FILE=/root/.estic-dbpass
[[ -f $DBPASS_FILE ]] || openssl rand -hex 24 > $DBPASS_FILE
DBPASS=$(cat $DBPASS_FILE)
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='estic'" | grep -q 1 || sudo -u postgres psql -c "CREATE ROLE estic LOGIN PASSWORD '$DBPASS'"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='estic'" | grep -q 1 || sudo -u postgres psql -c "CREATE DATABASE estic OWNER estic"
sudo -u postgres psql -d estic -c "CREATE EXTENSION IF NOT EXISTS pg_trgm"

echo "== 4/7 Rakendus"
id estic >/dev/null 2>&1 || useradd --system --create-home --home-dir /srv/estic-home --shell /usr/sbin/nologin estic
if [[ -d $APP/.git ]]; then sudo -u estic git -C $APP fetch -q origin "$BRANCH" && sudo -u estic git -C $APP checkout -q -B "$BRANCH" "origin/$BRANCH"
else mkdir -p $APP && chown estic:estic $APP && sudo -u estic git clone -q -b "$BRANCH" https://github.com/urmomark/ESTIC.git $APP; fi
if [[ ! -f $APP/.env ]]; then
  cat > $APP/.env <<ENV
DATABASE_URL=postgres://estic:$DBPASS@localhost:5432/estic
SITE_URL=https://$DOMAIN
COOKIE_SECURE=true
TRUST_PROXY=true
REGISTRATION_OPEN=false
NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=$(openssl rand -base64 32)
CRAWL_LEGAL_CONFIRMED=ei
IMPORT_COMPANY_ROLES=ei
ENV
  chown estic:estic $APP/.env && chmod 600 $APP/.env
fi
cd $APP
sudo -u estic npm ci --no-audit --no-fund
sudo -u estic npm run db:migrate
sudo -u estic npm run db:seed
sudo -u estic npm run build
# Äriregistri avaandmed (CC BY 4.0) – lubatud allikas
sudo -u postgres psql -d estic -c "INSERT INTO source_policies (domain, status, terms_url, legal_basis_note, import_allowed, confirmed_at)
  VALUES ('avaandmed.ariregister.rik.ee','lubatud','https://avaandmed.ariregister.rik.ee','Äriregistri avaandmed, CC BY 4.0', true, now())
  ON CONFLICT (domain) DO UPDATE SET status='lubatud', import_allowed=true"

echo "== 5/7 Teenused"
cp deploy/systemd/estic-web.service /etc/systemd/system/
cat > /etc/systemd/system/estic-ariregister.service <<UNIT
[Unit]
Description=Äriregistri avaandmete uuendus
After=network-online.target postgresql.service
[Service]
Type=oneshot
User=estic
WorkingDirectory=$APP
EnvironmentFile=$APP/.env
ExecStart=/usr/bin/bash scripts/update-ariregister.sh
UNIT
cat > /etc/systemd/system/estic-ariregister.timer <<UNIT
[Unit]
Description=Äriregistri uuendus iga päev 05:00
[Timer]
OnCalendar=*-*-* 05:00:00 Europe/Tallinn
Persistent=true
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now estic-web estic-ariregister.timer

echo "== 6/7 nginx + HTTPS"
cat > /etc/nginx/sites-available/estic-single.conf <<NGX
limit_req_zone \$binary_remote_addr zone=estfirm:20m rate=5r/s;
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN www.$DOMAIN;
    client_max_body_size 1m;
    access_log /var/log/nginx/estfirm.access.log;
    location /_next/static/ { proxy_pass http://127.0.0.1:3000; expires 365d; add_header Cache-Control "public, immutable"; }
    location / {
        limit_req zone=estfirm burst=20 nodelay;
        limit_req_status 429;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Host \$host;
    }
}
NGX
ln -sf /etc/nginx/sites-available/estic-single.conf /etc/nginx/sites-enabled/estic-single.conf
nginx -t && systemctl reload nginx
certbot --nginx --non-interactive --agree-tos -m "$EMAIL" -d "$DOMAIN" -d "www.$DOMAIN" --redirect || echo "!! HTTPS ebaõnnestus – kontrolli, kas DNS osutab sellele serverile, ja käivita: certbot --nginx -d $DOMAIN -d www.$DOMAIN"

echo "== 7/7 Äriregistri andmete esimene laadimine (mõni minut)"
systemctl start estic-ariregister.service || echo "!! Andmete laadimine ebaõnnestus: journalctl -u estic-ariregister"
echo
echo "Valmis: https://$DOMAIN"
echo "Andmebaasi parool: $DBPASS_FILE. Logid: journalctl -u estic-web -f"
