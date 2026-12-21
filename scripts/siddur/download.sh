#!/usr/bin/env bash
#
# Download the Hebrew text of Siddur Ashkenaz, which the siddur's page quotes, then stamp the date in
# apps/siddur/src/collected.json. Run generate.ts beside this file after it.
#
# Daat's is the one edition in Sefaria's export with the whole Shabbat morning service; its other
# Hebrew editions and every English one leave the Shabbat sections empty.
#
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
source "$PROJECT_ROOT/scripts/sefaria-export.env"
URL="$SEFARIA_EXPORT/json/Liturgy/Siddur/Siddur%20Ashkenaz/Hebrew/Daat%20Siddur%20Ashkenaz.json"
OUT="$PROJECT_ROOT/data/siddur/siddur-daat.json"

mkdir -p "$(dirname "$OUT")"
curl -sf -o "$OUT" "$URL"
modified="$(curl -sfI "$URL" | tr -d '\r' | grep -i '^last-modified:' | cut -d' ' -f2-)"
node "$PROJECT_ROOT/scripts/stamp-collected.ts" siddur siddur-text "$modified"
