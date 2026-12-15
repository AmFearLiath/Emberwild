// Zustand: echte Werte des laufenden Spiels. Ohne Spiel (admin.html) sagt die Seite das und zeigt den Speicher.
import { G } from '../../core/G.js';
import { verifyEngineState } from '../../engine/verification.js';
import { el, add, clear, card, stat, empty, num, bytes } from '../kit.js';

const N = 120;
export default {
  async mount(root, ctx) {
    const est = await navigator.storage?.estimate?.().catch(() => null);
    const disk = card('Speicher dieses Browsers', el('ul', { class: 'adm-kv' }, [['Belegt', est ? bytes(est.usage) : 'unbekannt'], ['Verfügbar', est ? bytes(est.quota) : 'unbekannt'], ['Davon Spielstände und Einstellungen', bytes(Object.keys(localStorage).reduce((a, k) => a + localStorage.getItem(k).length, 0))]].map(([a, b]) => el('li', {}, el('span', { text: a }), el('b', { text: b })))));
    if (!ctx.ingame) { add(root, empty('Hier läuft gerade kein Spiel', 'Leistung und Lage der Welt siehst du, wenn du im Spiel F9 drückst und diese Seite öffnest.'), disk); return undefined; }
    const perf = el('div', { class: 'adm-stats' }), world = el('div', { class: 'adm-stats' }), hist = [];
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path'), line = document.createElementNS(NS, 'line');
    svg.setAttribute('viewBox', `0 0 ${N} 50`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'adm-spark'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Bildzeit der letzten Minute');
    for (const [k, v] of [['x1', 0], ['x2', N], ['y1', 50 - 16.7], ['y2', 50 - 16.7]]) line.setAttribute(k, v); line.setAttribute('class', 'goal'); svg.append(line, path);
    const cap = el('p', { class: 'adm-hint' });
    const draw = () => {
      const s = G.loop?.stats || {}, r = G.renderer?.info, t = G.clock?.getTime?.(), eng = verifyEngineState();
      hist.push(s.frameMs || 0); if (hist.length > N) hist.shift();
      path.setAttribute('d', hist.map((v, i) => `${i ? 'L' : 'M'}${N - hist.length + i} ${(50 - Math.min(50, v)).toFixed(1)}`).join(''));
      cap.textContent = `Bildzeit der letzten Minute. Die gestrichelte Linie ist das Ziel von 16,7 ms (60 Bilder je Sekunde). Schlechtestes Bild: ${(s.worstMs || 0).toFixed(0)} ms.`;
      clear(perf); add(perf, stat('Bilder je Sekunde', Math.round(s.fps || 0), '', { tone: s.fps < 30 ? 'bad' : s.fps < 50 ? 'warn' : '' }), stat('Bildzeit', `${(s.frameMs || 0).toFixed(1)} ms`, `Rechnen ${(s.cpuUpdate || 0).toFixed(1)}, Zeichnen ${(s.cpuRender || 0).toFixed(1)}`), stat('Zeichenaufrufe', num(r?.render?.calls)), stat('Dreiecke', num(r?.render?.triangles)), stat('Geometrien', num(r?.memory?.geometries)), stat('Texturen', num(r?.memory?.textures)));
      const memCount = Array.from(G.npcMemory?.store?.values?.() || []).reduce((sum, arr) => sum + arr.length, 0);
      const bondCount = G.npcSocial?.playerBonds?.size || 0;
      clear(world); add(world, stat('Gebiet', G.world?.current?.name || G.world?.id || '–'), stat('Uhrzeit', t ? `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}` : '–', G.clock?.currentPhase?.label || ''), stat('Gegner', num(G.monsters?.list?.length)), stat('Bewohner', num(G.npcs?.list?.length), `${memCount} Erinnerungen · ${bondCount} Bindungen`), stat('Held', G.character?.name || '–', `Stufe ${G.player?.level || 1}`), stat('Engine', eng.engineName, `Version ${eng.engineVersion || '–'}`));
    };
    draw();
    add(root, card('Leistung', perf, svg, cap), card('Lage', world), disk);
    const h = setInterval(draw, 500);
    return () => clearInterval(h);
  },
};
