// Minimal synchronous event bus (ARCHITECTURE §4).

export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this.map = new Map();
  }

  /** Subscribe; returns an unsubscribe function. */
  on(name, fn) {
    let set = this.map.get(name);
    if (!set) { set = new Set(); this.map.set(name, set); }
    set.add(fn);
    return () => this.off(name, fn);
  }

  /** Subscribe for one emission only. */
  once(name, fn) {
    const off = this.on(name, (p) => { off(); fn(p); });
    return off;
  }

  off(name, fn) {
    const set = this.map.get(name);
    if (set) set.delete(fn);
  }

  /** Emit synchronously. A throwing listener is logged but never breaks the others. */
  emit(name, payload) {
    const set = this.map.get(name);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try { fn(payload); } catch (e) { console.error(`[events] listener for "${name}" threw`, e); }
    }
  }
}
