@echo off
REM ASHFALL starten: braucht Python 3 (python.org). Danach http://localhost:8000 in Chrome oeffnen.
cd /d "%~dp0"
echo ASHFALL laeuft auf http://localhost:8000  (in Chrome oeffnen, Strg+C beendet)
start "" http://localhost:8000
python -m http.server 8000 --bind 127.0.0.1
