@echo off
REM Startet den eigenstaendigen Vaelith GitHub Update- & Dienst-Server auf Port 8090.
REM Laeuft komplett getrennt vom Spielserver (Port 8000) – egal ob Python oder Node laeuft.
cd /d "%~dp0"
echo Starte Vaelith Update-Server auf http://127.0.0.1:8090  (Strg+C beendet)
node server\vaelith-updater.mjs
