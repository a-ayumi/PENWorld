#!/bin/zsh
set -euo pipefail

export PATH="$HOME/.local/bin:$HOME/.local/opt/node/bin:$PATH"

IOS_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WEB_DIR="$(cd "$IOS_DIR/.." && pwd)"
DEST_DIR="$IOS_DIR/App/Resources/WebDist"

# PACKS_DIR（せかいパックの 場所）が あれば、中身を アプリにも 入れる
node "$IOS_DIR/scripts/build-packs.mjs"

echo "==> Building PENWorld web bundle (VITE_NO_SW=1)..."
(cd "$WEB_DIR" && VITE_NO_SW=1 npm run build)

echo "==> Syncing dist/ -> ios/App/Resources/WebDist/..."
rm -rf "$DEST_DIR"
mkdir -p "$DEST_DIR"
cp -R "$WEB_DIR/dist/"* "$DEST_DIR/"
echo "==> WebDist ready ($(du -sh "$DEST_DIR" | awk '{print $1}'))"
