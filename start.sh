#!/usr/bin/env bash
# Ashfall — single start command. Serves the game on http://localhost:8000 (no network needed).
cd "$(dirname "$0")"
PORT="${PORT:-8000}"
echo "Ashfall running at http://localhost:${PORT}  (open in Chrome, Ctrl+C to stop)"
exec python3 -m http.server "$PORT" --bind 127.0.0.1
