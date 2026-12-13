// Ein Ton fertig zum Abspielen: gerechnet und auf gleiche Lautheit gebracht.
import { Synth, loudness, hashStr } from '../dsp.js';
import { renderNote, INST } from './instruments.js';

export const RATE = 32000;
const TARGET = { hold: -19, ring: -17, kit: -15 };
export function renderTone({ id, note, v = 0, p }) {
  const s = new Synth(RATE, hashStr(`${id}:${note}:${v}`)); s.mono = true;
  const r = renderNote(s, id, note, p), lu = loudness(r.ch, RATE), g = Math.pow(10, Math.min(60, TARGET[INST[id].type] + (r.gain || 0) - lu) / 20);
  for (const c of r.ch) for (let i = 0; i < c.length; i++) { const y = c[i] * g; c[i] = Number.isFinite(y) ? y : 0; }
  return { ch: r.ch, loop: r.loop };
}
