// ============================================================================
// EMBERENGINE CLEAN-ROOM REWRITE — HIGH-PERFORMANCE ENGINE KERNEL
// ----------------------------------------------------------------------------
// Decoupled 60Hz fixed simulation tick with time accumulator & alpha interpolation.
// Modular subsystem pipeline, GPU context recovery, and full VRAM disposal.
// ============================================================================

import * as THREE from 'three';
import { G, isSimState } from '../core/G.js';
import { disposeHierarchy } from './disposal.js';

export const ENGINE_STAGES = {
  INPUT: 0,
  SIMULATION: 10,
  POST_SIMULATION: 20,
  RENDER: 30,
  POST_RENDER: 40
};

export class EmberKernel {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {Object} [config]
   */
  constructor(canvas, config = {}) {
    this.canvas = canvas;
    this.config = Object.assign({
      tickRate: 60,            // 60Hz deterministic fixed tick
      maxAccumulator: 0.20,    // Clamp to 200ms to avoid spiral of death
      antialias: false,
      powerPreference: 'high-performance',
      enableShadows: true,
      colorSpace: THREE.SRGBColorSpace,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.0
    }, config);

    // Runtime engine identity & verification contract
    this.isEmberKernel = true;
    this.engineId = 'ember';
    this.engineName = 'EmberEngine Clean-Room';
    this.engineVersion = 'v2.0';
    this.verifiedCleanRoom = true;

    this.fixedDt = 1 / this.config.tickRate;
    this.accumulator = 0;
    this.running = false;
    this._rafId = 0;
    this._lastTime = 0;
    this.renderAlpha = 0;

    // Time scaling & hit-stop controls
    this._hitStop = 0;
    this._slowMo = { scale: 1, remain: 0, total: 0 };

    // Time object contract for existing systems
    const kernel = this;
    this.time = {
      dt: this.fixedDt,
      realDt: 0,
      now: 0,
      realNow: 0,
      frame: 0,
      scale: 1,
      alpha: 0,
      hitStop(seconds) {
        kernel._hitStop = Math.max(kernel._hitStop, Math.min(0.20, Math.max(0, seconds)));
      },
      slowMo(scale, seconds) {
        kernel._slowMo.scale = Math.max(0.02, Math.min(1.0, scale));
        kernel._slowMo.remain = seconds;
        kernel._slowMo.total = seconds;
      },
      get hitStopping() {
        return kernel._hitStop > 0;
      }
    };
    G.time = this.time;

    // Subsystems sorted by order
    this.subsystems = [];
    this.systems = this.subsystems; // Compatibility alias
    this.renderFn = null;
    this.resizeHandlers = [];

    // Frame history & dev panel stats
    this.history = new Float32Array(120);
    this._hIdx = 0;
    this.stats = {
      fps: 60,
      frameMs: 16.67,
      cpuUpdate: 0,
      cpuRender: 0,
      cpuTotal: 0,
      worstMs: 0
    };

    // Performance & telemetry
    this.telemetry = {
      fps: 60,
      frameMs: 16.67,
      tickMs: 0,
      renderMs: 0,
      totalCpuMs: 0,
      ticksThisFrame: 0,
      accumulator: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
      programs: 0
    };

    this._fpsWindow = { count: 0, accumulated: 0, lastCheck: 0 };
    this._disposed = false;
  }

  /**
   * Initializes the Three.js WebGLRenderer, Scene, Camera, and lifecycle listeners.
   */
  init() {
    console.log('[EmberEngine] Initializing Clean-Room EmberKernel (60Hz Decoupled Tick)...');

    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: this.config.antialias,
      powerPreference: this.config.powerPreference,
      stencil: false,
      alpha: false
    });

    renderer.outputColorSpace = this.config.colorSpace;
    renderer.toneMapping = this.config.toneMapping;
    renderer.toneMappingExposure = this.config.toneMappingExposure;
    renderer.shadowMap.enabled = this.config.enableShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x0a0c10, 1.0);
    renderer.info.autoReset = false; // Manually reset per frame

    G.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1e26);
    scene.fog = new THREE.FogExp2(0x1a1e26, 0.02);
    G.scene = scene;

    const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 320);
    scene.add(camera);
    G.camera = camera;

    // Time object contract for existing systems
    const kernel = this;
    G.time = {
      dt: this.fixedDt,
      realDt: 0,
      now: 0,
      realNow: 0,
      frame: 0,
      scale: 1,
      alpha: 0,
      hitStop(seconds) {
        kernel._hitStop = Math.max(kernel._hitStop, Math.min(0.20, Math.max(0, seconds)));
      },
      slowMo(scale, seconds) {
        kernel._slowMo.scale = Math.max(0.02, Math.min(1.0, scale));
        kernel._slowMo.remain = seconds;
        kernel._slowMo.total = seconds;
      },
      get hitStopping() {
        return kernel._hitStop > 0;
      }
    };

    // Quality presets listener
    if (G.quality) {
      this.applyQuality(G.quality.preset, true);
    }
    G.events?.on('quality:changed', ({ preset }) => this.applyQuality(preset));

    // Responsive window resizing
    this._boundResize = () => this.resize();
    window.addEventListener('resize', this._boundResize);
    this.resize();

    // GPU Context Loss & Graceful State Preservation
    this._attachContextRecovery();

    console.log('[EmberEngine] EmberKernel online. Ready for subsystem mounting.');
  }

  /**
   * Registers a subsystem into the loop.
   * Compatible with Loop.add(name, order, fnOrSystem, opts).
   */
  add(name, order, fnOrSystem, opts = {}) {
    const fn = typeof fnOrSystem === 'function'
      ? fnOrSystem
      : (dt, rdt, alpha) => fnOrSystem.update(dt, rdt, alpha);

    const entry = {
      name,
      order,
      fn,
      real: !!opts.real,
      stage: opts.stage ?? (opts.real ? ENGINE_STAGES.POST_SIMULATION : ENGINE_STAGES.SIMULATION),
      cpuMs: 0,
      errored: false
    };

    this.subsystems.push(entry);
    this.subsystems.sort((a, b) => a.order - b.order);

    return () => {
      const idx = this.subsystems.indexOf(entry);
      if (idx >= 0) this.subsystems.splice(idx, 1);
    };
  }

  setRender(fn) {
    this.renderFn = fn;
  }

  /**
   * Direct render trigger (used by warm-up passes or screenshots).
   * @param {number} [dt=0.016]
   */
  render(dt = 0.016) {
    if (this.renderFn) {
      try {
        this.renderFn(dt, this.renderAlpha || 1.0);
      } catch (err) {
        console.warn('[EmberEngine] render() invocation error:', err);
      }
    } else if (G.renderer && G.scene && G.camera) {
      G.renderer.render(G.scene, G.camera);
    }
  }

  onResize(fn) {
    this.resizeHandlers.push(fn);
    fn(this.width, this.height, G.renderer.getPixelRatio());
  }

  resize() {
    if (!G.renderer || !G.camera) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.width = w;
    this.height = h;

    const pr = G.quality?.pixelRatio ? G.quality.pixelRatio() : Math.min(window.devicePixelRatio, 2);
    G.renderer.setPixelRatio(pr);
    G.renderer.setSize(w, h, true);

    G.camera.aspect = w / h;
    G.camera.updateProjectionMatrix();

    for (const handler of this.resizeHandlers) {
      try {
        handler(w, h, pr);
      } catch (err) {
        console.error('[EmberEngine] Resize handler threw:', err);
      }
    }
  }

  applyQuality(preset, initial = false) {
    if (!G.renderer || !preset) return;
    const r = G.renderer;
    const shadowsChanged = r.shadowMap.enabled !== preset.shadows;
    r.shadowMap.enabled = preset.shadows;

    if (G.camera) {
      G.camera.far = Math.max(120, (preset.drawDistance || 100) + 60);
      G.camera.updateProjectionMatrix();
    }

    if (!initial) {
      this.resize();
      if (shadowsChanged && G.scene) {
        G.scene.traverse((obj) => {
          if (!obj.material) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.needsUpdate = true;
        });
      }
      if (G.assets?.setAnisotropy) {
        G.assets.setAnisotropy(Math.min(preset.anisotropy || 1, r.capabilities.getMaxAnisotropy()));
      }
    }
  }

  /**
   * Starts the decoupled main simulation and render loop.
   */
  start() {
    if (this.running) return;
    this.running = true;
    this._lastTime = performance.now();
    this._fpsWindow.lastCheck = this._lastTime;

    const frameStep = (nowMs) => {
      if (!this.running) return;
      this._rafId = requestAnimationFrame(frameStep);
      this.frame(nowMs);
    };

    this._rafId = requestAnimationFrame(frameStep);
    console.log('[EmberEngine] Decoupled simulation loop started.');
  }

  /**
   * Stops the main loop.
   */
  stop() {
    this.running = false;
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
  }

  /**
   * Single frame tick: performs fixed simulation steps, followed by rendering.
   * @param {number} nowMs - Performance timestamp in milliseconds
   */
  frame(nowMs) {
    if (this._lastTime === 0) {
      this._lastTime = nowMs;
      return;
    }

    const frameStart = performance.now();
    let realDt = (nowMs - this._lastTime) / 1000;
    this._lastTime = nowMs;

    if (!(realDt > 0)) realDt = 0;
    realDt = Math.min(realDt, 0.1); // Clamp spike

    // Slow motion calculation
    let scale = 1.0;
    const sm = this._slowMo;
    if (sm.remain > 0) {
      sm.remain -= realDt;
      const k = sm.remain / Math.max(0.001, sm.total);
      const ease = k > 0.333 ? 1.0 : Math.max(0, k / 0.333);
      scale = 1.0 + (sm.scale - 1.0) * ease * ease * (3.0 - 2.0 * ease);
      if (sm.remain <= 0) {
        sm.remain = 0;
        scale = 1.0;
      }
    }

    // Hit-stop pause
    let activeDt = realDt * scale;
    if (this._hitStop > 0) {
      this._hitStop -= realDt;
      activeDt = 0;
    }

    if (!isSimState()) {
      activeDt = 0;
    }

    // Accumulate time for fixed 60Hz tick
    this.accumulator += activeDt;
    if (this.accumulator > this.config.maxAccumulator) {
      this.accumulator = this.config.maxAccumulator;
    }

    const time = G.time;
    time.realDt = realDt;
    time.scale = scale;
    time.realNow += realDt;
    time.frame++;

    // Execute Fixed Simulation Ticks
    let tickCount = 0;
    const simStart = performance.now();
    while (this.accumulator >= this.fixedDt) {
      time.dt = this.fixedDt;
      time.now += this.fixedDt;

      // Update simulation subsystems
      for (let i = 0; i < this.subsystems.length; i++) {
        const sys = this.subsystems[i];
        if (sys.real) continue; // Realtime systems execute once per frame
        const t0 = performance.now();
        try {
          sys.fn(this.fixedDt, realDt, 1.0);
        } catch (err) {
          if (!sys.errored) {
            sys.errored = true;
            console.error(`[EmberEngine] Simulation system "${sys.name}" error:`, err);
          }
        }
        sys.cpuMs = sys.cpuMs * 0.9 + (performance.now() - t0) * 0.1;
      }

      this.accumulator -= this.fixedDt;
      tickCount++;
    }
    const simEnd = performance.now();

    // Compute interpolation alpha for smooth sub-frame rendering
    this.renderAlpha = this.accumulator / this.fixedDt;
    time.alpha = this.renderAlpha;

    // Realtime / Post-simulation systems (Camera, UI, Audio)
    for (let i = 0; i < this.subsystems.length; i++) {
      const sys = this.subsystems[i];
      if (!sys.real) continue;
      const t0 = performance.now();
      try {
        sys.fn(realDt, realDt, this.renderAlpha);
      } catch (err) {
        if (!sys.errored) {
          sys.errored = true;
          console.error(`[EmberEngine] Realtime system "${sys.name}" error:`, err);
        }
      }
      sys.cpuMs = sys.cpuMs * 0.9 + (performance.now() - t0) * 0.1;
    }

    // Execute Render Step
    const renderStart = performance.now();
    if (this.renderFn) {
      try {
        this.renderFn(realDt, this.renderAlpha);
      } catch (err) {
        if (!this._renderErrored) {
          this._renderErrored = true;
          console.error('[EmberEngine] Render callback threw:', err);
        }
      }
    }
    const renderEnd = performance.now();

    G.input?.endFrame();

    // Update Telemetry & FPS Counters
    this._updateTelemetry(nowMs, frameStart, simEnd - simStart, renderEnd - renderStart, tickCount);
  }

  historyOrdered() {
    const n = this.history.length, out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = this.history[(this._hIdx + i) % n];
    return out;
  }

  _updateTelemetry(nowMs, frameStart, tickMs, renderMs, tickCount) {
    const totalCpu = performance.now() - frameStart;
    this.telemetry.tickMs = this.telemetry.tickMs * 0.9 + tickMs * 0.1;
    this.telemetry.renderMs = this.telemetry.renderMs * 0.9 + renderMs * 0.1;
    this.telemetry.totalCpuMs = this.telemetry.totalCpuMs * 0.9 + totalCpu * 0.1;
    this.telemetry.ticksThisFrame = tickCount;
    this.telemetry.accumulator = this.accumulator;

    this.stats.cpuUpdate = +this.telemetry.tickMs.toFixed(2);
    this.stats.cpuRender = +this.telemetry.renderMs.toFixed(2);
    this.stats.cpuTotal = +this.telemetry.totalCpuMs.toFixed(2);

    this.history[this._hIdx] = totalCpu;
    this._hIdx = (this._hIdx + 1) % this.history.length;
    this.stats.worstMs = Math.max(this.stats.worstMs * 0.98, totalCpu);

    this._fpsWindow.count++;
    this._fpsWindow.accumulated += (nowMs - (this._fpsWindow.lastCheck || nowMs));
    this._fpsWindow.lastCheck = nowMs;

    if (this._fpsWindow.accumulated >= 500) {
      this.telemetry.fps = Math.round((this._fpsWindow.count * 1000) / this._fpsWindow.accumulated);
      this.telemetry.frameMs = +(1000 / Math.max(1, this.telemetry.fps)).toFixed(2);
      this.stats.fps = this.telemetry.fps;
      this.stats.frameMs = this.telemetry.frameMs;
      this._fpsWindow.count = 0;
      this._fpsWindow.accumulated = 0;

      if (G.renderer?.info) {
        const inf = G.renderer.info;
        this.telemetry.drawCalls = inf.render.calls;
        this.telemetry.triangles = inf.render.triangles;
        this.telemetry.geometries = inf.memory.geometries;
        this.telemetry.textures = inf.memory.textures;
        this.telemetry.programs = inf.programs ? inf.programs.length : 0;
      }
    }
  }

  /**
   * Returns live renderer telemetry matching legacy info() shape + engine stats.
   */
  info() {
    return {
      calls: this.telemetry.drawCalls,
      tris: this.telemetry.triangles,
      geometries: this.telemetry.geometries,
      textures: this.telemetry.textures,
      programs: this.telemetry.programs,
      fps: this.telemetry.fps,
      tickMs: +this.telemetry.tickMs.toFixed(2),
      renderMs: +this.telemetry.renderMs.toFixed(2),
      engine: 'EmberEngine Clean-Room v2'
    };
  }

  _attachContextRecovery() {
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      console.warn('[EmberEngine] WebGL context lost! Safely preserving state...');

      try {
        if (G.save && G.character) {
          G.save.write('gpu_context_loss');
        }
      } catch (err) {
        console.error('[EmberEngine] State emergency save failed:', err);
      }

      if (typeof window !== 'undefined' && window.sessionStorage) {
        try {
          window.sessionStorage.setItem('ew_gpu_recovery_active', '1');
          if (G.buildingWorkshop?.active && G.buildingWorkshop.currentBlueprint) {
            window.sessionStorage.setItem('ew_workshop_recovery_bp', JSON.stringify(G.buildingWorkshop.currentBlueprint));
            window.sessionStorage.setItem('ew_workshop_recovery_was_open', '1');
          }
        } catch (_) {}
      }

      setTimeout(() => {
        window.location.reload();
      }, 1200);
    });

    this.canvas.addEventListener('webglcontextrestored', () => {
      console.warn('[EmberEngine] WebGL context restored. Reloading...');
      window.location.reload();
    });
  }

  /**
   * Fully disposes the engine, tearing down WebGL buffers and listeners.
   */
  destroy() {
    if (this._disposed) return;
    this._disposed = true;
    this.stop();

    if (this._boundResize) {
      window.removeEventListener('resize', this._boundResize);
    }

    if (G.scene) {
      disposeHierarchy(G.scene, { verbose: true });
    }

    if (G.renderer) {
      try {
        G.renderer.dispose();
      } catch (_) {}
    }

    this.subsystems.length = 0;
    this.resizeHandlers.length = 0;
    console.log('[EmberEngine] EmberKernel destroyed cleanly.');
  }
}
