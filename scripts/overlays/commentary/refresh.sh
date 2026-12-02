#!/usr/bin/env bash
#
# Refresh public/data/overlays/commentary/counts.json from Sefaria's links export.
#
# Downloads the links CSVs (skipping any already present at the right size),
# regenerates the counts, and reports what moved. Sefaria re-exports on the 1st
# of each month, so there is no point running this more often than monthly.
#
# Usage:
#   scripts/overlays/commentary/refresh.sh            # refresh
#   scripts/overlays/commentary/refresh.sh --force    # re-download everything
#
set -euo pipefail

INDEX_URL="https://www.sefaria.org/api/index/"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
source "$PROJECT_ROOT/scripts/sefaria-export.env"
BUCKET="$SEFARIA_EXPORT/links"
LINKS_DIR="$PROJECT_ROOT/data/overlays/commentary/sefaria-links"
INDEX="$PROJECT_ROOT/data/overlays/commentary/sefaria-index.json"
COUNTS="$PROJECT_ROOT/public/data/overlays/commentary/counts.json"

FORCE=0
[[ "${1:-}" == "--force" ]] && FORCE=1

# Header field for a file in the bucket, or empty if it is not there.
remote_header() {
  curl -sfI "$BUCKET/links$1.csv" 2>/dev/null | tr -d '\r' \
    | awk -v want="$2" 'tolower($1) == want":" {print $2}'
}

# How many files the export has. Ask the bucket rather than hardcoding a range:
# the count has grown before (13 -> 17), and downloading a short range gives you
# a partial corpus that still processes cleanly and is wrong in ways that are
# hard to spot, because the files are split alphabetically by source text.
echo "Checking how many files the export has..."
count=0
while [[ $count -lt 100 ]] && curl -sfI "$BUCKET/links$count.csv" >/dev/null 2>&1; do
  count=$((count + 1))
done

if [[ $count -eq 0 ]]; then
  echo "Could not reach $BUCKET — is the bucket still there?" >&2
  exit 1
fi

# The date Sefaria built this export. Worth noting alongside the counts: it is
# how old the shipped data is, whatever the commit date says.
export_date="$(curl -sfI "$BUCKET/links0.csv" | tr -d '\r' \
  | grep -i '^last-modified:' | cut -d' ' -f2- || true)"
last=$((count - 1))
echo "Export has $count files (links0..links$last)."
[[ -n "$export_date" ]] && echo "Exported: $export_date"

mkdir -p "$LINKS_DIR"

echo
for i in $(seq 0 "$last"); do
  file="$LINKS_DIR/links$i.csv"
  remote_size="$(remote_header "$i" 'content-length')"
  if [[ $FORCE -eq 0 && -f "$file" ]]; then
    local_size="$(wc -c < "$file" | tr -d ' ')"
    if [[ "$local_size" == "$remote_size" ]]; then
      echo "  links$i.csv — already current, skipping"
      continue
    fi
  fi
  echo "  links$i.csv — downloading ($(( ${remote_size:-0} / 1024 / 1024 ))MB)"
  curl -sf -o "$file" "$BUCKET/links$i.csv"
done

total_mb=$(du -smL "$LINKS_DIR" | cut -f1)
echo
echo "Links CSVs: ${total_mb}MB in $LINKS_DIR (gitignored)"

# Sefaria's index of the library. A commentary is filed under whatever shelf
# it comments on rather than as commentary — see resolve_shelf() in
# process_sefaria_links.py — and without this index a category called Mishnah
# is mostly not the Mishnah. Fetched every time: it is 4MB and it must
# describe the same library the links describe.
echo
echo "Downloading Sefaria's library index..."
if ! curl -sf --max-time 300 -o "$INDEX.tmp" "$INDEX_URL"; then
  rm -f "$INDEX.tmp"
  echo "Could not download $INDEX_URL" >&2
  exit 1
fi
mv "$INDEX.tmp" "$INDEX"
# Whether it is really the index, rather than merely valid JSON, is checked by
# shelves() in process_sefaria_links.py, which refuses to run on a file that
# does not look like one. Getting that wrong silently reverts every commentary
# in the library to the shelf it is filed on.
echo "Library index: $(( $(wc -c < "$INDEX") / 1024 ))KB in $INDEX (gitignored)"

# Keep the outgoing counts so we can say what the refresh actually changed.
previous=""
if [[ -f "$COUNTS" ]]; then
  previous="$(mktemp -t commentary-counts-previous)"
  cp "$COUNTS" "$previous"
fi

echo
python3 "$SCRIPT_DIR/process_sefaria_links.py"

if [[ -n "$previous" ]]; then
  echo
  echo "=============================================================="
  echo "What changed"
  echo "=============================================================="
  python3 "$SCRIPT_DIR/compare_counts.py" "$previous" "$COUNTS"
  rm -f "$previous"
fi

# The export's date rather than the run's: it is how old the counts are.
echo
if [[ -n "$export_date" ]]; then
  node "$PROJECT_ROOT/scripts/stamp-collected.ts" tanakh sefaria-links "$export_date"
else
  echo "WARNING: the bucket gave no export date; stamp it by hand:" >&2
  echo "  node scripts/stamp-collected.ts tanakh sefaria-links YYYY-MM-DD" >&2
fi

echo "Done. Review the diff to public/data/overlays/commentary/counts.json before committing."
