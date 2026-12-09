// Generic object pool with an active list (swap-remove, O(1) release).

export class Pool {
  /**
   * @param {() => any} create   factory for new objects
   * @param {(o: any) => void} [reset]  called on release
   * @param {number} [max=Infinity]  hard cap on live objects (acquire returns null when full)
   */
  constructor(create, reset, max = Infinity) {
    this.create = create;
    this.reset = reset || null;
    this.max = max;
    this.free = [];
    this.active = [];
  }

  /** Get an object (or null if the cap is reached). */
  acquire() {
    if (this.active.length >= this.max) return null;
    const o = this.free.pop() || this.create();
    o._poolIndex = this.active.length;
    this.active.push(o);
    return o;
  }

  /** Return an object to the pool. Safe to call during forEachActive iteration from the end. */
  release(o) {
    const i = o._poolIndex;
    if (i === undefined || i < 0 || this.active[i] !== o) return;
    const last = this.active.pop();
    if (last !== o) { this.active[i] = last; last._poolIndex = i; }
    o._poolIndex = -1;
    if (this.reset) this.reset(o);
    this.free.push(o);
  }

  /** Iterate active objects backwards (release-safe). */
  forEachActive(fn) {
    for (let i = this.active.length - 1; i >= 0; i--) fn(this.active[i], i);
  }

  releaseAll() {
    for (let i = this.active.length - 1; i >= 0; i--) this.release(this.active[i]);
  }

  get size() { return this.active.length; }
}
