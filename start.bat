@echo off
REM Emberwild starten: braucht Python 3 (python.org). Danach http://localhost:8000 in Chrome oeffnen.
REM tools/serve.py sorgt dafuer, dass Chrome nach einem Update keine alten Spieldateien aus dem Cache laedt.
cd /d "%~dp0"
echo Emberwild laeuft auf http://localhost:8000  (in Chrome oeffnen, Strg+C beendet)
start "" http://localhost:8000
python tools\serve.py 8000
