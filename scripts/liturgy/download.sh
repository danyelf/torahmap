#!/bin/bash
# Download the Koren siddur and machzorim, Hebrew and English, from Sefaria's export bucket into
# the folder build.py reads.
#
#     scripts/liturgy/download.sh [raw-dir]     (default ~/data/torahmap/liturgy/raw)
#
# These are Sefaria's merged files, the only form the bucket offers whole books in.
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/../sefaria-export.env"
BASE_URL="$SEFARIA_EXPORT/json/Liturgy"
OUT_DIR="${1:-$HOME/data/torahmap/liturgy/raw}"

mkdir -p "$OUT_DIR"

# Fetch one file, leaving the existing copy untouched if anything goes wrong.
fetch() {
    local url=$1
    local dest=$2
    local tmp="${dest}.download"

    if ! curl -fsSL "$url" -o "$tmp"; then
        rm -f "$tmp"
        echo "ERROR: could not download $url" >&2
        return 1
    fi
    mv "$tmp" "$dest"
}

# A book: its file name here, its category path in the bucket, its title.
download_book() {
    local name=$1
    local category=$2
    local title=$3
    local path="${category// /%20}/${title// /%20}"
    path="${path//;/%3B}"

    echo "Downloading $title..."
    fetch "$BASE_URL/$path/Hebrew/merged.json" "$OUT_DIR/$name.he.json"
    fetch "$BASE_URL/$path/English/merged.json" "$OUT_DIR/$name.en.json"
}

download_book koren "Siddur" "The Koren Shalem Siddur; Ashkenaz"
download_book koren-rh "High Holidays" "The Koren Rosh HaShana Mahzor; Ashkenaz"
download_book koren-yk "High Holidays" "The Koren Yom Kippur Mahzor; Ashkenaz"
