@echo off
REM Vaelith / Emberwild starten: bevorzugt den Node.js Portal- & API-Server (Discord, Savegames, GitHub-Updates).
REM Falls Node.js nicht installiert ist, wird automatisch auf python tools\serve.py zurueckgefallen.
cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL%==0 (
  echo Starte Vaelith Portal- und API-Server auf http://localhost:8000  (Strg+C beendet)
  start "" http://localhost:8000
  node server\vaelith-server.mjs
  goto :eof
)

echo Node.js nicht gefunden - starte statischen Fallback-Server (Python) auf http://localhost:8000
start "" http://localhost:8000
python tools\serve.py 8000
