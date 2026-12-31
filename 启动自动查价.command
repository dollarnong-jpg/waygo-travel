#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
for browser in "$HOME"/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-*/chrome-headless-shell(N); do
 export WAYGO_CHROME="$browser"
done
for app in "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac-*/"Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"(N); do
 export WAYGO_VISIBLE_CHROME="$app"
done
if [[ "${1:-}" == "air" ]]; then exec node service/directServer.mjs; fi
exec node service/server.mjs
