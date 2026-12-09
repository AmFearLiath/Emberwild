#!/usr/bin/env bash
# Emberwild — single start command. Serves the game on http://localhost:8000 (no network needed).
# tools/serve.py makes Chrome revalidate code files, so an update never runs against stale cached modules.
cd "$(dirname "$0")"
PORT="${PORT:-8000}"
exec python3 tools/serve.py "$PORT"
