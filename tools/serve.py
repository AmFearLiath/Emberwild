"""Lokaler Spielserver fuer Emberwild (statt `python -m http.server`).

Der eingebaute Python-Server schickt keine Cache-Anweisungen. Chrome haelt Code-Dateien dann eine Zeit lang fuer
aktuell und laedt nach einem Update alte Module (z. B. eine Questliste ohne die neuen Kapitel). Hier muessen Code und
Daten (.html/.js/.mjs/.css/.json) bei jedem Laden kurz beim Server nachfragen; unveraenderte Dateien kommen als
304 zurueck, das Laden bleibt schnell. Bilder, Modelle und Audio duerfen einen Tag im Cache bleiben.

Aufruf: python tools/serve.py [PORT]   (Standard 8000, nur 127.0.0.1)
"""
import http.server
import os
import sys

CODE = ('.html', '.js', '.mjs', '.css', '.json')


class Server(http.server.ThreadingHTTPServer):
    # Das Spiel lädt Hunderte kleiner Dateien auf einmal; mit der üblichen Warteschlange (5) weist Windows Anfragen ab.
    request_queue_size = 256


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}

    def end_headers(self):
        path = self.path.split('?', 1)[0].lower()
        if path.endswith('/') or path.endswith(CODE):
            self.send_header('Cache-Control', 'no-cache')
        else:
            self.send_header('Cache-Control', 'public, max-age=86400')
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    with Server(('127.0.0.1', port), Handler) as srv:
        print(f'Emberwild laeuft auf http://localhost:{port}  (Strg+C beendet)')
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
