#!/usr/bin/env bash
# Äriregistri avaandmete allalaadimine ja import (käivita iga päev, nt kell 05:00).
#   bash scripts/update-ariregister.sh            → lihtandmed + üldandmed + kommertspandid
#   WITH_PERSONS=jah bash scripts/update-ariregister.sh   → lisaks juhatus ja osanikud (vajab IMPORT_COMPANY_ROLES=jah)
# Andmed: https://avaandmed.ariregister.rik.ee (CC BY 4.0)
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${ARIREGISTER_BASE:-https://avaandmed.ariregister.rik.ee/sites/default/files/avaandmed}"
DIR="${ARIREGISTER_DIR:-/var/tmp/ariregister}"
mkdir -p "$DIR"

fetch() {  # $1 = failinimi ilma .zip-ita
  echo "Laen: $1"
  curl -fsSL --retry 3 -A "ESTFIRM/0.1 (+https://estfirm.ee)" -o "$DIR/$1.zip" "$BASE/$1.zip"
  rm -f "$DIR/$1"
  unzip -o -q "$DIR/$1.zip" -d "$DIR"
  # Arhiivi sees võib fail olla veidi teise nimega – võta uusim sobiv
  local f; f=$(ls -t "$DIR"/*"${1%.*}"* 2>/dev/null | grep -v '\.zip$' | head -1)
  echo "$f"
}

CSV=$(fetch ettevotja_rekvisiidid__lihtandmed.csv | tail -1)
npm run --silent import:companies -- --file "$CSV" --source avaandmed.ariregister.rik.ee

JSON=$(fetch ettevotja_rekvisiidid__yldandmed.json | tail -1)
npm run --silent import:ariregister -- yldandmed "$JSON"

JSON=$(fetch ettevotja_rekvisiidid__kommertspandid.json | tail -1)
npm run --silent import:ariregister -- pandid "$JSON"

if [[ "${WITH_PERSONS:-}" == "jah" ]]; then
  JSON=$(fetch ettevotja_rekvisiidid__kaardile_kantud_isikud.json | tail -1)
  npm run --silent import:ariregister -- isikud "$JSON"
  JSON=$(fetch ettevotja_rekvisiidid__osanikud.json | tail -1)
  npm run --silent import:ariregister -- osanikud "$JSON"
fi
rm -f "$DIR"/*.json "$DIR"/*.csv   # säästa ketast, zip-id jäävad järgmise korra võrdluseks
echo "Äriregistri uuendus valmis: $(date)"
