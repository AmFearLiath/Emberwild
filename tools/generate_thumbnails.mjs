import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = 8011;

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/save-thumbnails') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const outDir = path.join(ROOT, 'assets', 'thumbnails');
        if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
        const filePath = path.join(outDir, 'thumbnails.json');
        fs.writeFileSync(filePath, body, 'utf8');
        const count = Object.keys(JSON.parse(body)).length;
        console.log(`[Thumbnail Builder] Successfully wrote ${count} thumbnails to ${filePath}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, count }));
        setTimeout(() => {
          console.log('[Thumbnail Builder] Done. Closing server.');
          server.close();
          process.exit(0);
        }, 1000);
      } catch (err) {
        console.error('[Thumbnail Builder] Error saving thumbnails:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Static file serving
  let reqPath = decodeURIComponent(req.url.split('?')[0]);
  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(ROOT, reqPath.replace(/^\//, ''));

  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const mimeMap = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.mjs': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gltf': 'model/gltf+json',
    '.bin': 'application/octet-stream',
    '.glb': 'model/gltf-binary'
  };

  const contentType = mimeMap[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[Thumbnail Builder] Server running on http://127.0.0.1:${PORT}`);
  const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const targetUrl = `http://127.0.0.1:${PORT}/tools/render_batch.html`;

  console.log('[Thumbnail Builder] Launching Edge headless to render thumbnails...');
  const edge = spawn(edgePath, [
    '--headless',
    '--disable-gpu=false',
    '--enable-webgl',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    targetUrl
  ]);

  edge.stdout.on('data', data => console.log('[Edge]', data.toString()));
  edge.stderr.on('data', data => {
    const s = data.toString();
    if (!s.includes('task_manager') && !s.includes('elevation_service')) {
      console.log('[Edge]', s.trim());
    }
  });

  edge.on('close', code => {
    console.log(`[Edge] Process exited with code ${code}`);
  });

  // Timeout guard (60 seconds)
  setTimeout(() => {
    console.warn('[Thumbnail Builder] Timeout reached (60s). Closing.');
    try { edge.kill(); } catch (e) {}
    server.close();
    process.exit(1);
  }, 30000);
});

