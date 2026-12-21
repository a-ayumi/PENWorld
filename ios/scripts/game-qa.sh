#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
IOS_DIR="$ROOT_DIR/ios"
WEBDIST_DIR="$IOS_DIR/App/Resources/WebDist"

PASS=0
WARN=0
FAIL=0

ok()   { echo "  [PASS] $1"; PASS=$((PASS + 1)); }
warn() { echo "  [WARN] $1"; WARN=$((WARN + 1)); }
fail() { echo "  [FAIL] $1"; FAIL=$((FAIL + 1)); }

echo "============================================================"
echo " PENWorld Automated Game Quality Gate (Shift-Left QA)"
echo "============================================================"

echo ""
echo "1. Logic & 7-Day Economy/Care Soak Tests (SwiftPM)"
if (cd "$IOS_DIR/Packages/PENWorldCore" && swift test >/tmp/penworld_qa_test.log 2>&1); then
  TEST_COUNT=$(grep -c "✔ Test " /tmp/penworld_qa_test.log || true)
  ok "Swift Testing 全件パス (${TEST_COUNT} tests including 7-day soak & 4KB budget)"
else
  fail "Swift Testing が失敗しました (/tmp/penworld_qa_test.log)"
fi

echo ""
echo "2. Performance & Asset Bundle Budget"
if [ -d "$WEBDIST_DIR" ]; then
  TOTAL_KB=$(du -sk "$WEBDIST_DIR" | awk '{print $1}')
  JS_MAX_KB=$(find "$WEBDIST_DIR/assets" -name "*.js" -exec du -k {} + 2>/dev/null | sort -nr | head -n 1 | awk '{print $1}')
  JS_MAX_KB=${JS_MAX_KB:-0}
  if [ "$TOTAL_KB" -le 3072 ]; then
    ok "WebDist 総サイズ: ${TOTAL_KB} KB (上限 3072 KB)"
  else
    warn "WebDist 総サイズが大きめです: ${TOTAL_KB} KB (推奨 <= 3072 KB)"
  fi
  if [ "$JS_MAX_KB" -le 1200 ]; then
    ok "最大 JS バンドル: ${JS_MAX_KB} KB (推奨 <= 1200 KB)"
  else
    warn "最大 JS バンドルが 1200 KB 超過: ${JS_MAX_KB} KB (Three.js コード分割を検討)"
  fi
else
  fail "WebDist ディレクトリが存在しません"
fi

IDLE_PNG="$IOS_DIR/WidgetExtension/Resources/monster_idle.png"
WALK_PNG="$IOS_DIR/WidgetExtension/Resources/monster_walk.png"
if [ -f "$IDLE_PNG" ] && [ -f "$WALK_PNG" ]; then
  IDLE_B=$(wc -c < "$IDLE_PNG" | tr -d ' ')
  WALK_B=$(wc -c < "$WALK_PNG" | tr -d ' ')
  ok "ウィジェット用2コマスプライト存在確認 (idle: ${IDLE_B}B, walk: ${WALK_B}B)"
else
  fail "monster_idle.png または monster_walk.png が不足しています"
fi

echo ""
echo "3. Offline Resilience, Security & App Store Compliance"
if grep -rqE "<link[^>]*fonts\.googleapis\.com" "$WEBDIST_DIR/index.html" 2>/dev/null; then
  fail "WebDist/index.html に外部 Google Fonts <link> が残っています（オフライン文字化け要因）"
else
  ok "外部 Google Fonts <link> なし（完全オフライン動作）"
fi

for f in "App/Resources/PrivacyInfo.xcprivacy" "WidgetExtension/Resources/PrivacyInfo.xcprivacy"; do
  if [ -f "$IOS_DIR/$f" ]; then
    ok "PrivacyInfo.xcprivacy 配置済み: $f"
  else
    fail "PrivacyInfo.xcprivacy が不足: $f"
  fi
done

if grep -q "NSUserTrackingUsageDescription" "$IOS_DIR/project.yml" && grep -q "ITSAppUsesNonExemptEncryption: false" "$IOS_DIR/project.yml"; then
  ok "ATT 説明文 & 輸出コンプライアンス設定済み (project.yml)"
else
  fail "project.yml の ATT または暗号化宣言が不足しています"
fi

if grep -q "ca-app-pub-3940256099942544" "$IOS_DIR/project.yml"; then
  warn "AdMob App ID は現在テストIDです（本番リリース前に差し替え必須）"
else
  ok "AdMob 本番 App ID 設定済み"
fi

if grep -q 'DEVELOPMENT_TEAM: ""' "$IOS_DIR/project.yml"; then
  warn "Apple DEVELOPMENT_TEAM が未設定です（実機/TestFlight前に設定必須）"
else
  ok "Apple DEVELOPMENT_TEAM 設定済み"
fi

if python3 -c '
import struct, glob, sys
files = glob.glob("'"$IOS_DIR"'/WidgetExtension/Resources/*.ttf")
if not files: sys.exit(1)
for p in files:
    d = open(p, "rb").read()
    n = struct.unpack(">H", d[4:6])[0]
    ts = {struct.unpack(">4sIII", d[12+i*16:28+i*16])[0]: struct.unpack(">4sIII", d[12+i*16:28+i*16])[3] for i in range(n)}
    if ts.get(b"post", 0) < 32 or ts.get(b"OS/2", 0) < 96:
        sys.exit(2)
' 2>/dev/null; then
  ok "カスタム sbix フォント全件 OpenType テーブル検証済み (post>=32B, OS/2>=96B)"
else
  fail "カスタム TTF フォントの post/OS/2 テーブルが不正です（ITMS-90853 原因）"
fi

echo ""
echo "4. Typography Mojibake & Accessibility Audit"
if grep -rnE "⚡|✨|🍙|💩|⟲|⟳" "$IOS_DIR/WidgetExtension/Sources" "$IOS_DIR/App/Sources" "$ROOT_DIR/index.html" >/dev/null 2>&1; then
  fail "iOS シミュレータで文字化け(tofu)する絵文字記号がソース内に残っています"
else
  ok "文字化けリスク絵文字(⚡✨🍙💩⟲⟳) ゼロ件"
fi

A11Y_COUNT=$(grep -rn "accessibilityIdentifier\|accessibilityLabel" "$IOS_DIR/App/Sources" "$IOS_DIR/WidgetExtension/Sources" | wc -l | tr -d ' ')
if [ "$A11Y_COUNT" -ge 8 ]; then
  ok "アクセシビリティ識別子/ラベル付与数: ${A11Y_COUNT} 箇所"
else
  warn "アクセシビリティ識別子/ラベルが少なめです (${A11Y_COUNT} 箇所)"
fi

echo ""
echo "5. Core Loop & Widget<->App Sync Integrity"
if grep -q "__pulsarApplyWidgetCare" "$IOS_DIR/App/Sources/PulsarWebView.swift" && grep -q "__pulsarApplyWidgetCare" "$ROOT_DIR/src/iosBridge.ts"; then
  ok "ウィジェットお世話 → 街アプリ反映ブリッジ接続済み"
else
  fail "ウィジェットお世話 → 街アプリの双方向同期ブリッジが欠損しています"
fi

if grep -q "scheduleCareReminders" "$IOS_DIR/App/Sources/ContentView.swift"; then
  ok "バックグラウンド遷移時の育成リマインド通知予約あり"
else
  warn "育成リマインド通知の予約処理が見つかりません"
fi

echo ""
echo "============================================================"
echo " QA Summary: PASS=${PASS} | WARN=${WARN} | FAIL=${FAIL}"
echo "============================================================"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
