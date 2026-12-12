#!/usr/bin/env bash
# Uue versiooni paigaldus. Käivita oma arvutist või LB1-st, kust on SSH ligipääs kõigile serveritele.
#   bash deploy/scripts/deploy.sh            → paigaldab origin/main uusima versiooni
# Ehitab rakenduse ÜKS kord APP1-l ja kopeerib sama ehituse APP2-le (sama build ID ja serveritoimingute võti).
set -euo pipefail
source "$(dirname "$0")/../servers.env"
SSH="ssh -o BatchMode=yes"
REV=$($SSH "$APP1" "cd /srv/estic && sudo -u estic git fetch -q origin main && git rev-parse --short origin/main")
echo "Paigaldan versiooni $REV"

# 1. Ehitus APP1-l
$SSH "$APP1" "cd /srv/estic && sudo -u estic git checkout -q --detach $REV && sudo -u estic npm ci --no-audit --no-fund \
  && sudo -u estic DEPLOYMENT_ID=$REV npm run build"   # Next loeb .env faili (sh NEXT_SERVER_ACTIONS_ENCRYPTION_KEY)

# 2. Andmebaasi migratsioonid (ühe korra)
$SSH "$APP1" "cd /srv/estic && sudo -u estic npm run db:migrate"

# 3. Sama ehitus APP2-le
$SSH "$APP2" "cd /srv/estic && sudo -u estic git fetch -q origin main && sudo -u estic git checkout -q --detach $REV && sudo -u estic npm ci --no-audit --no-fund"
$SSH "$APP1" "sudo rsync -a --delete /srv/estic/.next/ estic@$APP2:/srv/estic/.next/"

# 4. Taaskäivitus ükshaaval (teine server teenindab vahepeal)
for h in "$APP1" "$APP2"; do
  $SSH "$h" "sudo systemctl restart estic-web && sleep 5 && curl -fsS -o /dev/null http://localhost:3000/ && echo \"$h OK\""
done

# 5. Roomikud ja ajastatud tööd
for h in "$CRAWL1" "$CRAWL2"; do
  $SSH "$h" "cd /srv/estic && sudo -u estic git fetch -q origin main && sudo -u estic git checkout -q --detach $REV && sudo -u estic npm ci --no-audit --no-fund && sudo systemctl restart estic-crawler && echo \"$h OK\""
done
echo "Versioon $REV on paigaldatud."
