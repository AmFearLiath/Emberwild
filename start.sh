#!/usr/bin/env bash
# Vaelith / Emberwild — single start command.
# Prefers the Node.js Portal & API Server (Discord OAuth2, Cloud Savegames, Admin GitHub Updates & Service Restart).
# Falls back to Python static server only if Node.js is not installed.
cd "$(dirname "$0")"
PORT="${PORT:-8000}"

if command -v node >/dev/null 2>&1; then
  export PORTAL_PORT="${PORTAL_PORT:-$PORT}"
  exec node server/vaelith-server.mjs
fi

exec python3 tools/serve.py "$PORT"
