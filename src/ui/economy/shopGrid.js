// Auslage des Händlers und Rückkauf-Regal: die Kacheln des Inventars, aber ein Klick (links oder rechts) ruft onPick(entry),
// und statt der Macht steht der Preis auf der Kachel.
import { TileGrid } from '../inventory/tiles.js';

export class ShopGrid extends TileGrid {
  /** o: {pack, kind, icons, drag, price(item) → Gold, onPick(entry), hint(item) → Text} */
  constructor(o) { super({ ...o, items: () => o.pack.items, capacity: o.pack.capacity, context: 'shop' }); }
}
