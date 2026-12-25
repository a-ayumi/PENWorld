#!/bin/zsh
set -euo pipefail

export PATH="$HOME/.local/bin:$HOME/.local/opt/node/bin:$PATH"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

PROJECT_NAME="PENWorld"
SCHEME="PENWorld"
BUNDLE_ID="com.daso.penworld"
DERIVED_DATA="${DERIVED_DATA:-$ROOT_DIR/DerivedData}"
ARTIFACTS_DIR="$ROOT_DIR/.harness-artifacts"
SIMULATOR_NAME="${SIMULATOR_NAME:-iPhone 17 Pro}"

filter_xcode_output() {
  if command -v xcsift >/dev/null 2>&1; then
    xcsift
  else
    awk '/error:|warning:|fatal error:|BUILD SUCCEEDED|BUILD FAILED|TEST SUCCEEDED|TEST FAILED/ { print }'
  fi
}

resolve_simulator_udid() {
  local matched
  matched="$(xcrun simctl list devices available -j | /usr/bin/jq -r --arg name "$SIMULATOR_NAME" '[.devices[] | .[] | select(.isAvailable == true and .name == $name)][0].udid // empty')"
  if [[ -n "$matched" ]]; then
    echo "$matched"
    return 0
  fi
  local booted
  booted="$(xcrun simctl list devices booted -j | /usr/bin/jq -r '[.devices[] | .[] | select(.state == "Booted" and (.name | test("iPhone")))][0].udid // empty')"
  if [[ -n "$booted" ]]; then
    echo "$booted"
    return 0
  fi
  xcrun simctl list devices available -j | /usr/bin/jq -r '[.devices | to_entries[] | select(.key | test("iOS")) | .value[] | select(.isAvailable == true and (.name | test("iPhone")))][0].udid // empty'
}

cmd_web_build() {
  "$ROOT_DIR/scripts/build-web.sh"
}

cmd_format() {
  swiftformat "$ROOT_DIR"
}

cmd_lint() {
  swiftlint lint --quiet --strict
}

cmd_unit_test() {
  (cd "$ROOT_DIR/Packages/PENWorldCore" && swift test)
}

cmd_generate() {
  [[ -d "$ROOT_DIR/App/Resources/WebDist" ]] || cmd_web_build
  xcodegen generate --spec "$ROOT_DIR/project.packs.yml"
}

cmd_build() {
  [[ -d "$ROOT_DIR/${PROJECT_NAME}.xcodeproj" ]] || cmd_generate
  local udid
  udid="$(resolve_simulator_udid)"
  set -o pipefail
  xcodebuild \
    -project "$ROOT_DIR/${PROJECT_NAME}.xcodeproj" \
    -scheme "$SCHEME" \
    -configuration Debug \
    -destination "platform=iOS Simulator,id=${udid}" \
    -derivedDataPath "$DERIVED_DATA" \
    build 2>&1 | filter_xcode_output
}

cmd_sim_boot() {
  local udid
  udid="$(resolve_simulator_udid)"
  xcrun simctl boot "$udid" 2>/dev/null || true
  open -a Simulator >/dev/null 2>&1 || true
  xcrun simctl bootstatus "$udid" -b
  echo "BOOTED_UDID=$udid"
}

cmd_sim_run() {
  cmd_web_build
  cmd_generate
  cmd_sim_boot
  cmd_build
  local udid app_path widget_path
  udid="$(resolve_simulator_udid)"
  app_path="$DERIVED_DATA/Build/Products/Debug-iphonesimulator/${PROJECT_NAME}.app"
  widget_path="$app_path/PlugIns/PENWorldWidgetExtension.appex"
  # シミュレータ用 Ad-Hoc 署名に App Group Entitlement を確実に埋め込む
  codesign --force --sign - --entitlements "$ROOT_DIR/WidgetExtension/Entitlements/PENWorldWidgetExtension.entitlements" "$widget_path"
  codesign --force --sign - --entitlements "$ROOT_DIR/App/Entitlements/PENWorld.entitlements" "$app_path"
  xcrun simctl install "$udid" "$app_path"
  xcrun simctl terminate "$udid" "$BUNDLE_ID" 2>/dev/null || true
  xcrun simctl launch "$udid" "$BUNDLE_ID"
}

cmd_ui_tree() {
  local udid
  udid="$(resolve_simulator_udid)"
  axe describe-ui --udid "$udid"
}

cmd_screenshot() {
  local out_path="${1:-$ARTIFACTS_DIR/latest.png}"
  mkdir -p "$(dirname "$out_path")"
  local udid
  udid="$(resolve_simulator_udid)"
  xcrun simctl io "$udid" screenshot "$out_path"
  echo "SCREENSHOT=$out_path"
}

cmd_verify() {
  echo "==> [1/6] Web Build"
  cmd_web_build
  echo "==> [2/6] SwiftFormat"
  cmd_format
  echo "==> [3/6] SwiftLint (strict)"
  cmd_lint
  echo "==> [4/6] PENWorldCore Unit Tests"
  cmd_unit_test
  echo "==> [5/6] XcodeGen Generate"
  cmd_generate
  echo "==> [6/6] iOS Simulator Build (App + WidgetExtension)"
  cmd_build
  echo "==> ALL PENWORLD IOS VERIFICATION GATES PASSED"
}

case "${1:-help}" in
  web-build)  cmd_web_build ;;
  format)     cmd_format ;;
  lint)       cmd_lint ;;
  unit-test)  cmd_unit_test ;;
  generate)   cmd_generate ;;
  build)      cmd_build ;;
  sim-boot)   cmd_sim_boot ;;
  sim-run)    cmd_sim_run ;;
  ui-tree)    cmd_ui_tree ;;
  screenshot) shift; cmd_screenshot "$@" ;;
  qa)         "$ROOT_DIR/scripts/game-qa.sh" ;;
  verify)     cmd_verify ;;
  *)
    echo "Usage: ./scripts/harness.sh {web-build|format|lint|unit-test|generate|build|sim-boot|sim-run|ui-tree|screenshot|qa|verify}"
    ;;
esac
