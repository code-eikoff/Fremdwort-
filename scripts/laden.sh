#!/bin/sh
# Wird vom Auftrag "Woerterbuch laden" auf GitHub gestartet: Liste bauen, speichern, Seite neu veröffentlichen.
set -e
python3 -m venv /tmp/venv
/tmp/venv/bin/pip install --quiet wordfreq==3.1.1
/tmp/venv/bin/python scripts/woerterbuch.py
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add wiktionary.txt
if git diff --cached --quiet; then echo "Keine Änderungen."; exit 0; fi
git commit -m "Wörterbuch aus dem Wiktionary aktualisiert"
git pull --rebase
git push
gh api -X POST "repos/$GITHUB_REPOSITORY/pages/builds" || echo "Seite ist noch nicht eingerichtet."
