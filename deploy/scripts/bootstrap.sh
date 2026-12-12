#!/usr/bin/env bash
# Esmane seadistus igas serveris (Ubuntu 24.04):  sudo bash bootstrap.sh <roll>
# roll: lb | app | db | db-replica | crawl
set -euo pipefail
ROLE="${1:?Kasutus: bootstrap.sh lb|app|db|db-replica|crawl}"
source "$(dirname "$0")/../servers.env"

apt-get update && apt-get -y upgrade
apt-get install -y ufw fail2ban unattended-upgrades git curl rsync
dpkg-reconfigure -f noninteractive unattended-upgrades

# Tulemüür: SSH kõigil; muu ainult vajalikele aadressidele
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
case "$ROLE" in
  lb)   ufw allow 80/tcp; ufw allow 443/tcp; apt-get install -y nginx certbot python3-certbot-nginx ;;
  app)  ufw allow from "$LB1" to any port 3000 proto tcp ;;
  db|db-replica)
        apt-get install -y postgresql-16
        for ip in "$APP1" "$APP2" "$CRAWL1" "$CRAWL2" "$DB2" "$DB1"; do ufw allow from "$ip" to any port 5432 proto tcp; done ;;
  crawl) ;;
esac
ufw --force enable

# Node.js 22 ja rakenduse kasutaja (mitte LB-l ega DB1-l)
if [[ "$ROLE" == app || "$ROLE" == crawl || "$ROLE" == db-replica ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs postgresql-client-16 || apt-get install -y nodejs postgresql-client
  id estic >/dev/null 2>&1 || useradd --system --create-home --home-dir /srv/estic-home --shell /usr/sbin/nologin estic
  mkdir -p /srv/estic && chown estic:estic /srv/estic
  echo "Klooni repo: sudo -u estic git clone https://github.com/urmomark/ESTIC.git /srv/estic"
  echo "Kopeeri /srv/estic/.env (vt deploy/env.production.example) ja chmod 600"
fi
echo "Valmis: $ROLE"
