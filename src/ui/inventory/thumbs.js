// Kleine Vorschaubilder der gemalten Symbole. Die Dateien in assets/icons sind 1024 × 1024 Pixel groß; ein volles Inventar
// bräuchte damit hunderte MB Bildspeicher. Hier wird jedes Bild einmal abseits des Hauptfadens verkleinert und als Blob gehalten.
//   thumb(url) → Promise<blobUrl> / thumbNow(url) → blobUrl | null
const SIZE = 176;
const PARALLEL = 6;
const cache = new Map();   // url → {url|null, p}
const queue = [];
let busy = 0;

export function thumbNow(url) { return cache.get(url)?.url || null; }

export function thumb(url) {
  let e = cache.get(url);
  if (!e) {
    e = { url: null, p: null };
    e.p = new Promise((done) => { queue.push({ url, e, done }); });
    cache.set(url, e);
    pump();
  }
  return e.p;
}

function pump() {
  while (busy < PARALLEL && queue.length) {
    const job = queue.shift();
    busy++;
    shrink(job.url).catch(() => job.url).then((u) => { job.e.url = u; job.done(u); busy--; pump(); });
  }
}

async function shrink(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  const bmp = await createImageBitmap(await res.blob(), { resizeWidth: SIZE, resizeHeight: SIZE, resizeQuality: 'high' });
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  c.getContext('2d').drawImage(bmp, 0, 0);
  bmp.close();
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.9));
  return URL.createObjectURL(blob);
}
