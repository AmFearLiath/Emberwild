// Nimmt die Katalogbilder der Bauwerke entgegen und legt sie unter assets/thumbnails/buildings/ ab.
//
//   node tools/build_thumbs.mjs                Empfänger starten (Port 8124, nur dieser Rechner)
//   im laufenden Spiel (Konsole der Seite):    (await import('/tools/build_thumbs.js')).all()
//
// Nötig nach neuen oder veränderten Bauplänen. Danach VERSION in src/worldsys/buildPreview.js erhöhen.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'thumbnails', 'buildings');
fs.mkdirSync(OUT, { recursive: true });
http.createServer((req, res) => {
  const origin = req.headers.origin || '';
  const local = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
  const head = local ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type' } : {};
  if (req.method === 'OPTIONS') { res.writeHead(204, head).end(); return; }
  const id = /^\/([a-z0-9_]+)$/.exec(req.url || '')?.[1];
  if (req.method !== 'POST' || !id || !local) { res.writeHead(400, head).end(); return; }
  const parts = [];
  req.on('data', (d) => parts.push(d));
  req.on('end', () => {
    fs.writeFileSync(path.join(OUT, `${id}.webp`), Buffer.concat(parts));
    res.writeHead(200, head).end('ok');
  });
}).listen(8124, '127.0.0.1', () => console.log('Empfänger bereit: http://127.0.0.1:8124'));
