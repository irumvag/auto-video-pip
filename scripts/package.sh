#!/usr/bin/env bash
# Builds the Chrome Web Store upload zip with only the files the extension needs.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(python3 -c "import json;print(json.load(open('manifest.json'))['version'])")
OUT="dist/auto-video-pip-$VERSION.zip"
mkdir -p dist && rm -f "$OUT"
zip -qr "$OUT" manifest.json background.js content.js popup.html popup.css popup.js \
  welcome.html welcome.css welcome.js icons -x '*.DS_Store'
echo "Built $OUT"
unzip -l "$OUT"
