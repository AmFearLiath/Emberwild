#!/usr/bin/env bash
# Starts the standalone Vaelith GitHub Update & Service Control Server (default port 8090).
# Runs independently alongside the game/portal server (port 8000 / Nginx / Apache / Python).
cd "$(dirname "$0")"
export UPDATER_PORT="${UPDATER_PORT:-8090}"
exec node server/vaelith-updater.mjs
