// Einheitliche Ingame-Einstellungen (verwendet die zentrale UI-Kit-Bibliothek .ewk-sanctuary):
// Funktioniert sowohl direkt EINGEBETTET im neuen Pausenmenü als auch eigenständig vom Titelbildschirm.
// Alle Optionen werden in 'emberwild.settings' gespeichert und sofort live auf Grafik, Audio, Kamera & HUD angewendet.
import { G } from '../core/G.js';
import { ACTIONS, keyLabel } from '../core/settings.js';
import { el, loadCSS, toggle, segmented, clear } from './dom.js';
import { initKit } from './kit/index.js';
import { mountArcaneVeins, mountArcaneBackdrop, MIST_SCENE } from './arcaneVeins.js';

const labelOf = (id) => G.t?.(`settings.controls.actions.${id}`) || (ACTIONS.find((a) => a.id === id) || { label: id }).label;

const BUSES = [
  { id: 'master', label: 'Gesamtlautstärke', desc: 'Hauptregler für alle Klänge in Vaelith' },
  { id: 'music', label: 'Musik', desc: 'Orchester- & Atmosphären-Soundtracks' },
  { id: 'sfx', label: 'Effekte & Kampf', desc: 'Zauber, Treffer, Schritte und Umgebungseffekte' },
  { id: 'ambience', label: 'Ambiente', desc: 'Wind, Feuerknistern, Wasser und Dorfatmosphäre' },
  { id: 'ui', label: 'Benutzeroberfläche', desc: 'Klicks, Pergament- & Runenklänge' },
];

const TABS = [
  { id: 'graphics', label: 'Grafik', i18n: 'settings.tabs.graphics' },
  { id: 'audio', label: 'Audio', i18n: 'settings.tabs.audio' },
  { id: 'camera', label: 'Kamera', i18n: null },
  { id: 'gameplay', label: 'Gameplay & HUD', i18n: 'settings.tabs.gameplay' },
  { id: 'controls', label: 'Tasten', i18n: 'settings.tabs.controls' },
  { id: 'account', label: 'Konto', i18n: 'settings.tabs.account' },
];

export class SettingsPanel {
  constructor() {
    this.tab = 'graphics';
    this.swapNote = null;
    this._embeddedHost = null;
    this._embeddedOpts = null;
    this._savedMasterBeforeBlur = null;
  }

  init() {
    initKit();
    G.ui.settings = this;
    loadCSS('settings', './src/ui/styles/settings.css?v=2');

    // Einheitliche Standalone-Sanctuary-Ansicht (für Titelbildschirm & Direktaufruf)
    this.tabsEl = el('div', { class: 'ewk-tabs' });
    this.bodyEl = el('div', { class: 'set-body scroll' });
    this.plaqueEl = el('div', { class: 'ewk-s-plaque', text: G.t?.('settings.title') || 'Einstellungen' });
    this.resetBtn = el('button', {
      type: 'button',
      class: 'ewk-btn sm',
      text: G.t?.('settings.reset_binds') || 'Tasten zurücksetzen',
      onclick: () => this._resetBinds(),
    });
    this.doneBtn = el('button', {
      type: 'button',
      class: 'ewk-btn sm primary',
      text: G.t?.('settings.done') || 'Fertig',
      onclick: () => G.ui.close('settings'),
    });

    this.el = el('div', { id: 'settings', class: 'ewk-sanctuary interactive' },
      el('button', { type: 'button', class: 'ewk-sanctuary-close', text: '×', title: 'Schließen (Esc)', onclick: () => G.ui.close('settings') }),
      el('div', { class: 'ewk-sanctuary-inner' },
        el('div', { class: 'ewk-sanctuary-head' },
          el('div', { class: 'fl l' }),
          this.plaqueEl,
          el('div', { class: 'fl' })
        ),
        this.tabsEl,
        this.bodyEl,
        el('div', { class: 'set-foot' },
          this.resetBtn,
          this.doneBtn
        )
      )
    );

    // Magischer Nebelschleier hinter dem eigenständigen Einstellungsfenster (wie im Pausenmenü)
    this.veilCanvas = el('canvas', { class: 'settings-mist-canvas' });
    this.veil = el('div', {
      id: 'settings-veil',
      class: 'hidden interactive',
      dataset: { sound: 'none' },
      onclick: () => G.ui.close('settings'),
    }, this.veilCanvas);
    document.getElementById('ui').appendChild(this.veil);

    this.veins = mountArcaneVeins(this.el, { palette: 'gold', density: 0.5, opacity: 0.72 });
    this.mist = mountArcaneBackdrop(this.veilCanvas, { scene: MIST_SCENE, palette: 'gold', transparent: true });

    G.events.on('locale:changed', () => {
      if (G.ui.isOpen('settings')) this.render();
      if (this._embeddedHost?.isConnected) this.renderEmbedded();
    });

    G.ui.register('settings', {
      el: this.el,
      modal: true,
      onOpen: () => {
        // Wenn das Pausenmenü offen ist, nahtlos in die integrierten Pausen-Einstellungen wechseln!
        if (G.ui.isOpen('pause') && G.ui.pause?.openSettingsInline) {
          G.ui.close('settings');
          G.ui.pause.openSettingsInline();
          return;
        }
        this.veil.classList.remove('hidden');
        this.mist?.start(MIST_SCENE);
        this.veins?.start();
        this.veins?.pulse(0.95);
        this.render();
      },
      onClose: () => {
        this.veil.classList.add('hidden');
        this.mist?.stop();
        this.veins?.stop();
        G.input.cancelCapture();
        this.swapNote = null;
        G.authDialog?._updateBadge?.();
        G.ui?.title?._buildMenu?.();
      },
    });

    // Gespeicherte Audio-, Grafik- & Tab-Stummschaltungs-Werte direkt beim Start anwenden
    for (const b of BUSES) G.audio?.setVolume?.(b.id, G.settings.get('volume.' + b.id));
    this._applyLiveGraphics();
    this._installFocusMute();
  }

  _installFocusMute() {
    if (this._focusMuteBound) return;
    this._focusMuteBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!G.settings?.get?.('muteUnfocused')) return;
      if (document.hidden) {
        this._savedMasterBeforeBlur = G.settings.get('volume.master') ?? 0.8;
        G.audio?.setVolume?.('master', 0);
      } else if (this._savedMasterBeforeBlur !== null) {
        G.audio?.setVolume?.('master', this._savedMasterBeforeBlur);
        this._savedMasterBeforeBlur = null;
      }
    });
  }

  _applyLiveGraphics() {
    const S = G.settings;
    if (!S) return;
    const bloom = S.get('bloomIntensity');
    if (bloom !== undefined) G.post?.setBloomMultiplier?.(bloom);
    const bright = S.get('brightness');
    if (bright !== undefined) G.post?.setBrightness?.(bright);
    const sh = S.get('shadows');
    if (sh !== undefined && G.renderer?.shadowMap) {
      G.renderer.shadowMap.enabled = sh !== false;
      G.renderer.shadowMap.needsUpdate = true;
    }
  }

  _resetBinds() {
    G.input.cancelCapture();
    this.swapNote = null;
    G.settings.resetKeybinds();
    this._refreshActiveViews();
  }

  _refreshActiveViews() {
    if (G.ui.isOpen('settings')) this.render();
    if (this._embeddedHost?.isConnected) this.renderEmbedded();
  }

  /** Bettet die kompletten Einstellungen nahtlos in das neue Pausenmenü-Panel ein. */
  mountEmbedded(hostEl, { onBack = null } = {}) {
    this._embeddedHost = hostEl;
    this._embeddedOpts = { onBack };
    this.renderEmbedded();
  }

  unmountEmbedded() {
    G.input?.cancelCapture?.();
    this.swapNote = null;
    this._embeddedHost = null;
    this._embeddedOpts = null;
  }

  renderEmbedded() {
    const host = this._embeddedHost;
    if (!host) return;
    clear(host);

    const tabsEl = el('div', { class: 'ewk-tabs' });
    const bodyEl = el('div', { class: 'set-body scroll embedded' });
    const resetBtn = el('button', {
      type: 'button',
      class: 'ewk-btn sm',
      text: G.t?.('settings.reset_binds') || 'Tasten zurücksetzen',
      onclick: () => this._resetBinds(),
    });
    const backBtn = el('button', {
      type: 'button',
      class: 'ewk-btn sm primary',
      text: '← Zurück zum Pausenmenü',
      onclick: () => this._embeddedOpts?.onBack?.(),
    });

    this._buildTabs(tabsEl, () => this.renderEmbedded());
    resetBtn.classList.toggle('hidden', this.tab !== 'controls');
    this._renderTabBody(bodyEl, () => this.renderEmbedded(), () => !!this._embeddedHost?.isConnected);

    host.append(
      tabsEl,
      bodyEl,
      el('div', { class: 'set-foot embedded' }, resetBtn, backBtn)
    );
  }

  render() {
    if (this.plaqueEl) this.plaqueEl.textContent = G.t?.('settings.title') || 'Einstellungen';
    if (this.resetBtn) this.resetBtn.textContent = G.t?.('settings.reset_binds') || 'Tasten zurücksetzen';
    if (this.doneBtn) this.doneBtn.textContent = G.t?.('settings.done') || 'Fertig';
    this._buildTabs(this.tabsEl, () => this.render());
    this.resetBtn.classList.toggle('hidden', this.tab !== 'controls');
    this._renderTabBody(this.bodyEl, () => this.render(), () => G.ui.isOpen('settings'));
  }

  _buildTabs(tabsEl, rerender) {
    clear(tabsEl);
    for (const t of TABS) {
      const text = (t.i18n && G.t?.(t.i18n)) || t.label;
      tabsEl.appendChild(el('button', {
        type: 'button',
        class: `ewk-tab${this.tab === t.id ? ' active' : ''}`,
        dataset: { tab: t.id },
        text,
        onclick: () => {
          G.input?.cancelCapture?.();
          this.swapNote = null;
          this.tab = t.id;
          this.veins?.pulse?.(0.8);
          rerender();
        },
      }));
    }
  }

  grp(title) {
    return el('div', { class: 'ewk-set-grp', text: title });
  }

  row(label, sub, control) {
    return el('div', { class: 'ewk-set-row' },
      el('div', { class: 'ewk-set-lbl' }, label, sub ? el('small', { text: sub }) : null),
      control
    );
  }

  slider(get, set, o = {}) {
    const val = el('span', { text: '' });
    const r = el('input', {
      type: 'range',
      min: o.min ?? 0,
      max: o.max ?? 1,
      step: o.step ?? 0.01,
      value: get(),
    });
    if (o.id) r.id = o.id;
    const fmt = o.format || ((v) => Math.round(v * 100) + '%');
    const sync = () => { val.textContent = fmt(parseFloat(r.value)); };
    r.addEventListener('input', () => { set(parseFloat(r.value)); sync(); });
    sync();
    return el('div', { class: 'ewk-set-slider' }, r, val);
  }

  _renderTabBody(bodyEl, rerender, isActiveFn) {
    const b = clear(bodyEl);
    const S = G.settings;

    if (this.tab === 'graphics') {
      b.append(
        this.grp('Darstellung & Qualität'),
        this.row(
          G.t?.('settings.graphics.quality_preset') || 'Qualitätsstufe',
          G.t?.('settings.graphics.quality_desc') || 'Niedrig · Mittel · Hoch — wird sofort angewendet',
          segmented(
            [
              { value: 'low', label: G.t?.('settings.graphics.low') || 'Niedrig' },
              { value: 'medium', label: G.t?.('settings.graphics.medium') || 'Mittel' },
              { value: 'high', label: G.t?.('settings.graphics.high') || 'Hoch' },
            ],
            () => G.quality.name,
            (v) => { G.quality.set(v); this._applyLiveGraphics(); }
          )
        ),
        this.row(
          G.t?.('settings.graphics.brightness') || 'Helligkeit',
          G.t?.('settings.graphics.brightness_desc') || 'Erhöht die Ausleuchtung in Dungeons und Rissen',
          this.slider(() => S.get('brightness') ?? 1, (v) => { S.set('brightness', v); G.post?.setBrightness?.(v); }, { min: 0.6, max: 1.6, step: 0.05, id: 'set-brightness' })
        ),
        this.row(
          'Magie- & Bloom-Glanz',
          'Leuchtkraft von Zaubern, Kristallen, Fackeln und Adern (0% = aus)',
          this.slider(() => S.get('bloomIntensity') ?? 1, (v) => { S.set('bloomIntensity', v); G.post?.setBloomMultiplier?.(v); }, { min: 0, max: 1.5, step: 0.05, id: 'set-bloom' })
        ),
        this.row(
          'Dynamische Schatten',
          'Echtzeit-Schatten für Gebäude, Figuren und Bosse (aus spart GPU-Leistung)',
          toggle('', () => S.get('shadows') !== false, (v) => {
            S.set('shadows', v);
            if (G.renderer?.shadowMap) {
              G.renderer.shadowMap.enabled = v;
              G.renderer.shadowMap.needsUpdate = true;
            }
          })
        ),
        this.grp('Auflösung & Leistung'),
        this.row(
          G.t?.('settings.graphics.render_scale') || 'Render-Skalierung',
          G.t?.('settings.graphics.render_scale_desc') || 'Niedriger rendert weniger Pixel: schneller auf schwächeren GPUs',
          this.slider(() => S.get('renderScale') ?? 1, (v) => { S.set('renderScale', v); this._resizeSoon(); }, { min: 0.5, max: 1, step: 0.05, id: 'set-renderscale' })
        ),
        this.row(
          G.t?.('settings.graphics.auto_res') || 'Automatische Auflösung',
          G.t?.('settings.graphics.auto_res_desc') || 'Senkt die Render-Auflösung bei kurzzeitigen FPS-Einbrüchen automatisch',
          toggle('', () => S.get('autoResolution') !== false, (v) => S.set('autoResolution', v))
        ),
        this.row(
          G.t?.('settings.graphics.screen_shake') || 'Kamera-Wackeln',
          G.t?.('settings.graphics.screen_shake_desc') || 'Intensität von Treffer- und Boss-Erschütterungen',
          this.slider(() => S.get('screenShake') ?? 1, (v) => S.set('screenShake', v))
        ),
        this.row(
          G.t?.('settings.graphics.show_fps') || 'FPS-Anzeige',
          G.t?.('settings.graphics.show_fps_desc') || 'Bildrate & Framezeit oben links einblenden',
          toggle('', () => S.get('showFps'), (v) => S.set('showFps', v))
        )
      );
      return;
    }

    if (this.tab === 'audio') {
      b.append(this.grp('Lautstärke-Kanäle'));
      for (const bus of BUSES) {
        const busLabel = G.t?.(`settings.audio.${bus.id}`) || bus.label;
        b.append(this.row(
          busLabel,
          bus.desc,
          this.slider(() => S.get('volume.' + bus.id) ?? 0.7, (v) => {
            S.set('volume.' + bus.id, v);
            G.audio?.setVolume?.(bus.id, v);
          })
        ));
      }
      b.append(
        this.grp('Verhalten'),
        this.row(
          'Bei Tab-Wechsel stummschalten',
          'Pausiert Musik und Klänge automatisch, wenn das Browserfenster im Hintergrund ist',
          toggle('', () => !!S.get('muteUnfocused'), (v) => S.set('muteUnfocused', v))
        )
      );
      return;
    }

    if (this.tab === 'camera') {
      b.append(
        this.grp('Ansicht & Bewegung'),
        this.row(
          G.t?.('settings.gameplay.camera_view') || 'Kameraansicht',
          G.t?.('settings.gameplay.camera_view_desc') || 'Isometrisch oder Third-Person (Schnellwechsel mit F5)',
          segmented(
            [
              { value: 'iso', label: G.t?.('settings.gameplay.camera_iso') || 'Isometrisch' },
              { value: 'third', label: G.t?.('settings.gameplay.camera_third') || 'Third-Person' },
            ],
            () => G.cam?.view || S.get('cameraView') || 'iso',
            (v) => { if (G.cam) G.cam.setView(v, { announce: false }); else S.set('cameraView', v); }
          )
        ),
        this.row(
          G.t?.('settings.gameplay.wasd') || 'WASD-Bewegung',
          G.t?.('settings.gameplay.wasd_desc') || 'Steuere deinen Helden direkt mit der Tastatur relativ zur Kamera',
          toggle('', () => S.get('wasd'), (v) => S.set('wasd', v))
        ),
        this.row(
          G.t?.('settings.gameplay.tp_mouse_look') || 'Kamera folgt der Maus (Third-Person)',
          G.t?.('settings.gameplay.tp_mouse_look_desc') || 'Freie Maus-Kamera; Alt oder Esc gibt den Mauszeiger wieder frei',
          toggle('', () => S.get('tpMouseLook') !== false, (v) => S.set('tpMouseLook', v))
        ),
        this.grp('Feinabstimmung'),
        this.row(
          G.t?.('settings.gameplay.mouse_sensitivity') || 'Mausempfindlichkeit',
          G.t?.('settings.gameplay.mouse_sensitivity_desc') || 'Drehgeschwindigkeit der Kamera bei Mausbewegung',
          this.slider(() => S.get('mouseSensitivity') ?? 1, (v) => S.set('mouseSensitivity', v), { min: 0.3, max: 2.5, step: 0.05, id: 'set-mousesens' })
        ),
        this.row(
          'Zoom-Geschwindigkeit',
          'Reaktionsgeschwindigkeit des Mausrads beim Heraus- und Hineinzoomen',
          this.slider(() => S.get('camZoomSpeed') ?? 1, (v) => S.set('camZoomSpeed', v), { min: 0.5, max: 2.0, step: 0.05 })
        ),
        this.row(
          'Horizontale Kameradrehung umkehren',
          'Invertiert die Links-/Rechts-Drehung der Kamera',
          toggle('', () => !!S.get('invertCamX'), (v) => S.set('invertCamX', v))
        )
      );
      return;
    }

    if (this.tab === 'gameplay') {
      b.append(
        this.grp('Sprache & Benutzeroberfläche'),
        this.row(
          G.t?.('settings.language') || 'Sprache / Language',
          G.t?.('settings.language_desc') || 'Sprache der Benutzeroberfläche, Quests & Chroniken',
          segmented(
            [
              { value: 'de', label: G.t?.('settings.language_de') || 'Deutsch' },
              { value: 'en', label: G.t?.('settings.language_en') || 'English' },
            ],
            () => G.i18n?.getLocale?.() || S.get('language') || 'de',
            (v) => {
              G.i18n?.setLocale?.(v);
              S.set('language', v);
              rerender();
            }
          )
        ),
        this.row(
          'HUD-Skalierung',
          'Größe von Aktionsleiste, Minimap, Begleiter-Porträts und Bossleiste',
          this.slider(() => S.get('hudScale') ?? 1, (v) => S.set('hudScale', v), { min: 0.8, max: 1.25, step: 0.05 })
        ),
        this.row(
          'Minimap & Kompass anzeigen',
          'Blendet die runde Gebietskarte oben rechts ein oder aus',
          toggle('', () => S.get('showMinimap') !== false, (v) => S.set('showMinimap', v))
        ),
        this.row(
          'Quest-Chronik im HUD anzeigen',
          'Zeigt aktive Questziele unter dem Kompass an',
          toggle('', () => S.get('showQuestTracker') !== false, (v) => S.set('showQuestTracker', v))
        ),
        this.row(
          'Gegner-Namensschilder',
          'Lebensbalken und Elite-Affixe über Gegnern anzeigen',
          toggle('', () => S.get('showNameplates') !== false, (v) => S.set('showNameplates', v))
        ),
        this.row(
          'UI-Animationen & Lichteffekte',
          'Deaktivieren für ruhigere Menüs und geringere GPU-Last',
          toggle('', () => S.get('uiAnimations') !== false, (v) => S.set('uiAnimations', v))
        ),
        this.grp('Kampf, Beute & Welt'),
        this.row(
          G.t?.('settings.gameplay.damage_numbers') || 'Schadenszahlen',
          G.t?.('settings.gameplay.damage_numbers_desc') || 'Aufsteigende Schadenswerte bei Treffern im Kampf',
          toggle('', () => S.get('damageNumbers'), (v) => S.set('damageNumbers', v))
        ),
        this.row(
          G.t?.('settings.gameplay.loot_filter') || 'Beutefilter',
          G.t?.('settings.gameplay.loot_filter_desc') || 'Gewöhnliche Gegenstände am Boden ausblenden (im Spiel mit Y umschalten)',
          toggle('', () => S.get('lootFilter'), (v) => S.set('lootFilter', v))
        ),
        this.row(
          'Automatisches Speichern',
          'Intervall für die automatische Sicherung deines Spielstands',
          segmented(
            [
              { value: 0, label: 'Aus' },
              { value: 30, label: '30 s' },
              { value: 60, label: '1 Min' },
              { value: 180, label: '3 Min' },
              { value: 300, label: '5 Min' },
            ],
            () => Number(S.get('autosaveInterval') ?? 30),
            (v) => S.set('autosaveInterval', Number(v))
          )
        ),
        this.row(
          'Dungeon-Erneuerung (Reset)',
          'Dungeon-Truhen, Geheimräume und Bosse erneuern sich nach Ablauf der Abklingzeit',
          segmented(
            [
              { value: 0, label: 'Sofort' },
              { value: 15, label: '15 Min' },
              { value: 30, label: '30 Min' },
              { value: 60, label: '60 Min' },
            ],
            () => Number(S.get('dungeonResetTimer') ?? 15),
            (v) => S.set('dungeonResetTimer', Number(v))
          )
        )
      );
      return;
    }

    if (this.tab === 'account') {
      const user = G.auth?.getCurrentUser?.();
      const isDc = user?.discord && user.discord.connected;
      const card = el('div', { class: 'settings-account-card' });
      card.innerHTML = `
        <div class="ewk-sanctuary-box set-acc-head">
          <div class="set-acc-av">
            ${user?.discord?.avatar
              ? `<img src="${user.discord.avatar}" alt="Discord Avatar" />`
              : `<span>${(user?.username || 'U')[0].toUpperCase()}</span>`}
          </div>
          <div class="set-acc-info">
            <div class="set-acc-name">${user?.discord?.globalName || user?.username || 'Nicht angemeldet'}</div>
            <div class="set-acc-meta">
              ${isDc ? `<span class="set-dc-tag">@${user.discord.username}</span> · ` : ''}Reichs-Rolle: <b>${user?.role || 'Gast'}</b>
            </div>
            <div class="set-acc-id">
              ${isDc ? `Discord-ID: <code>${user.discord.id}</code>` : 'Lokales Profil / Gast-Sitzung'}
            </div>
          </div>
          ${user ? `<button type="button" class="ewk-btn sm" id="btn-edit-displayname">Name ändern</button>` : ''}
        </div>

        <div class="ewk-sanctuary-box set-dc-box">
          <div class="set-dc-title">${isDc ? '✓ Mit Discord verknüpft' : 'Keine Discord-Verknüpfung'}</div>
          <p class="set-dc-desc">
            ${isDc
              ? 'Deine Spielstände und Heldenfortschritte sind fest an deine Discord-ID gebunden und werden bei jeder Anmeldung automatisch geladen.'
              : 'Verknüpfe dein Konto mit Discord, um dein Profilbild anzuzeigen und deine Spielstände accountgebunden zu sichern.'}
          </p>
          <div class="set-dc-actions">
            ${isDc
              ? `<button type="button" class="ewk-btn sm danger" id="btn-settings-unlink-dc">Discord trennen</button>`
              : `<button type="button" class="ewk-btn sm primary" id="btn-settings-link-dc">Mit Discord verbinden</button>`}
            ${user ? `<button type="button" class="ewk-btn sm" id="btn-settings-logout" style="margin-left:auto;">Abmelden</button>` : ''}
          </div>
        </div>
      `;

      card.querySelector('#btn-edit-displayname')?.addEventListener('click', () => {
        const current = user?.username || 'Wanderer';
        const next = prompt('Neuen Herrscher- / Benutzernamen eingeben:', current);
        if (next && next.trim() && next.trim() !== current) {
          const trimmed = next.trim();
          user.username = trimmed;
          if (G.auth?.updateProfile) G.auth.updateProfile(user.id, { username: trimmed });
          else { G.auth?._saveUsers?.(); G.auth?._saveSession?.(); }
          G.events?.emit?.('user:updated', user);
          G.ui?.toast?.(`Benutzername auf „${trimmed}“ geändert.`, 3.0);
          rerender();
          G.authDialog?.renderBadge?.();
        }
      });

      card.querySelector('#btn-settings-unlink-dc')?.addEventListener('click', () => {
        if (confirm('Discord-Konto wirklich trennen? Deine Spielstände bleiben unter deiner Discord-ID gesichert.')) {
          G.auth?.unlinkDiscord?.(user.id);
          rerender();
        }
      });

      card.querySelector('#btn-settings-link-dc')?.addEventListener('click', () => {
        G.authDialog?.open?.('login');
      });

      card.querySelector('#btn-settings-logout')?.addEventListener('click', () => {
        G.auth?.logout?.();
        rerender();
      });

      b.append(card);
      return;
    }

    // Tab: Tastenbelegung ('controls')
    b.append(el('div', {
      class: 'set-hint',
      text: G.t?.('settings.controls.hint') || 'Klicke eine Taste an und drücke anschließend die gewünschte neue Taste oder Maustaste. Esc oder ein Klick daneben bricht ab; bereits belegte Tasten werden automatisch getauscht.',
    }));
    if (this.swapNote) {
      b.append(el('div', {
        class: 'set-swapnote',
        id: 'bind-swapnote',
        text: G.t?.('settings.controls.swapped', { text: this.swapNote.text }) || ('Getauscht: ' + this.swapNote.text),
      }));
    }
    let group = null;
    for (const a of ACTIONS) {
      if (a.group !== group) {
        group = a.group;
        const grpLabel = G.t?.(`settings.controls.groups.${group}`) || group;
        b.append(this.grp(grpLabel));
      }
      const actionLabel = G.t?.(`settings.controls.actions.${a.id}`) || a.label;
      const label = (S.data.keybinds[a.id] || []).map(keyLabel).join(' / ') || '—';
      const btn = el('button', { type: 'button', class: 'ewk-bind', id: 'bind-' + a.id, text: label });
      if (this.swapNote && this.swapNote.ids.includes(a.id)) btn.classList.add('swapped');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (G.input.captureJustEnded) return;
        G.input.cancelCapture();
        for (const x of bodyEl.querySelectorAll('.ewk-bind.wait')) x.classList.remove('wait');
        btn.classList.add('wait');
        btn.textContent = G.t?.('settings.controls.press_key') || 'Taste drücken…';
        btn.title = G.t?.('settings.controls.press_key_title') || 'Taste drücken oder dieses Feld mit der Maustaste anklicken. Esc bricht ab.';
        setTimeout(() => {
          if (!btn.isConnected || !isActiveFn()) return;
          G.input.captureNext((code) => {
            this.swapNote = null;
            if (code !== 'Escape' || a.id === 'pause') {
              const moved = S.bind(a.id, code) || [];
              if (moved.length) {
                const movedTexts = moved.map((m) => {
                  const actName = G.t?.(`settings.controls.actions.${m.id}`) || labelOf(m.id);
                  const kName = m.codes.map(keyLabel).join(' / ') || '—';
                  return G.t?.('settings.controls.moved_to', { action: actName, key: kName }) || `${actName} → ${kName}`;
                });
                this.swapNote = { ids: [a.id, ...moved.map((m) => m.id)], text: movedTexts.join(' · ') };
              }
            }
            rerender();
          }, {
            mouseTarget: btn,
            onCancel: () => { btn.classList.remove('wait'); btn.textContent = label; btn.title = ''; },
          });
        }, 0);
      });
      b.append(this.row(actionLabel, null, btn));
    }
  }

  /** Render-Skalierung entprellt anwenden. */
  _resizeSoon() {
    clearTimeout(this._rsT);
    this._rsT = setTimeout(() => G.engine?.resize?.(), 150);
  }
}
