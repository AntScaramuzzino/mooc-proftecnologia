#!/usr/bin/env bash
# Rigenera un corso e lo copia nella cartella pubblicata.
#   pip install mkdocs-material pymdown-extensions pyyaml jinja2
#   sorgenti/pubblica.sh giochi-didattici
set -euo pipefail
corso="${1:?uso: sorgenti/pubblica.sh <corso>}"
qui="$(cd "$(dirname "$0")" && pwd)"
lavoro="$(mktemp -d)"
trap 'rm -rf "$lavoro"' EXIT
cp -r "$qui/$corso" "$lavoro/$corso"
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="$qui/strumenti" python3 -m mooc_builder build "$lavoro/$corso"
test -f "$lavoro/$corso/site/index.html"
rm -rf "${qui:?}/../$corso"
cp -r "$lavoro/$corso/site" "$qui/../$corso"
echo "Pubblicato in $corso/"
