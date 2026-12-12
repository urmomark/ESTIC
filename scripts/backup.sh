#!/usr/bin/env bash
# Andmebaasi varundus: npm run db:backup  → backups/estic-AAAA-KK-PP-HHMM.dump
# Taastamine:  pg_restore --clean --if-exists -d "$DATABASE_URL" backups/<fail>.dump
set -euo pipefail
[ -f .env ] && set -a && . ./.env && set +a
mkdir -p backups
f="backups/estic-$(date +%Y-%m-%d-%H%M).dump"
pg_dump --format=custom --no-owner "$DATABASE_URL" > "$f"
echo "Varukoopia: $f"
# Hoia 14 viimast koopiat
ls -1t backups/*.dump | tail -n +15 | xargs -r rm --
