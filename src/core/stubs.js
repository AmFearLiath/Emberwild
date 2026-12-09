// No-op stand-ins for systems built concurrently by other contributors.
// G.audio follows the AudioSystem contract (ARCHITECTURE §14) so callers never need guards.
// It also counts calls, which the smoke test uses to verify e.g. footstep cadence.

export function createAudioStub() {
  const stats = { play: 0, footsteps: 0, lastFootstep: null, ids: {} };
  const volumes = {};
  return {
    isStub: true,
    stats,
    init() {},
    /** Unlock/resume the AudioContext after a user gesture (real system). */
    unlock() {},
    update() {},
    play(id, opts) { stats.play++; stats.ids[id] = (stats.ids[id] || 0) + 1; return null; },
    footstep(surface) { stats.footsteps++; stats.lastFootstep = surface; },
    setVolume(bus, v) { volumes[bus] = v; },
    getVolume(bus) { return volumes[bus]; },
    music: { setArea() {}, setIntensity() {}, boss() {}, stop() {} },
    ambience: { setArea() {}, stop() {} },
  };
}
