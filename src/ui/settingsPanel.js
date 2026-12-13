// Settings panel (Brief #102): graphics preset, per-bus volumes, gameplay toggles, key rebinding for
// every action. Values persist in 'emberwild.settings'; audio volumes are pushed to G.audio.setVolume.
import { G } from '../core/G.js';
import { ACTIONS, keyLabel } from '../core/settings.js';
import { el, loadCSS, toggle, segmented, clear } from './dom.js';

const labelOf = (id) => G.t?.(`settings.controls.actions.${id}`) || (ACTIONS.find((a) => a.id === id) || { label: id }).label;

const BUSES = [
  { id: 'master', label: 'Master' }, { id: 'music', label: 'Music' }, { id: 'sfx', label: 'Effects' },
  { id: 'ambience', label: 'Ambience' }, { id: 'ui', label: 'Interface' },
];

export class SettingsPanel {
  constructor() { this.tab = 'graphics'; }

  init() {
    loadCSS('settings', './src/ui/styles/settings.css');
    this.tabsEl = el('div', { class: 'tabs' });
    this.bodyEl = el('div', { class: 'body scroll' });
    this.titleEl = el('div', { class: 'panel-title', text: G.t?.('settings.title') || 'Settings' });
    this.resetBtn = el('button', { class: 'btn small', text: G.t?.('settings.reset_binds') || 'Reset key bindings', onclick: () => { G.input.cancelCapture(); this.swapNote = null; G.settings.resetKeybinds(); this.render(); } });
    this.doneBtn = el('button', { class: 'btn small primary', text: G.t?.('settings.done') || 'Done', onclick: () => G.ui.close('settings') });
    this.el = el('div', { id: 'settings', class: 'panel interactive' },
      this.titleEl,
      el('button', { class: 'panel-close', text: '×', onclick: () => G.ui.close('settings') }),
      this.tabsEl, this.bodyEl,
      el('div', { class: 'foot' },
        this.resetBtn,
        this.doneBtn));
    for (const [id, defaultLabel] of [['account', 'Konto & Discord'], ['graphics', 'Graphics'], ['audio', 'Audio'], ['gameplay', 'Gameplay'], ['controls', 'Controls']]) {
      const tabLabel = G.t?.(`settings.tabs.${id}`) || defaultLabel;
      this.tabsEl.appendChild(el('button', { class: 'tab', dataset: { tab: id }, text: tabLabel, onclick: () => { G.input.cancelCapture(); this.swapNote = null; this.tab = id; this.render(); } }));
    }
    // dim veil behind the panel so the title menu / game does not read through it
    this.veil = el('div', { id: 'settings-veil', class: 'hidden interactive', dataset: { sound: 'none' } });
    document.getElementById('ui').appendChild(this.veil);
    G.events.on('locale:changed', () => { if (G.ui.isOpen('settings')) this.render(); });
    G.ui.register('settings', {
      el: this.el, modal: true,
      onOpen: () => { this.veil.classList.remove('hidden'); this.render(); },
      onClose: () => {
        this.veil.classList.add('hidden');
        G.input.cancelCapture();
        this.swapNote = null;
        G.authDialog?._updateBadge?.();
        G.ui?.title?._buildMenu?.();
      },
    });
    // push stored volumes to the audio system at boot
    for (const b of BUSES) G.audio.setVolume(b.id, G.settings.get('volume.' + b.id));
  }

  row(label, sub, control) {
    return el('div', { class: 'row' }, el('div', { class: 'lbl' }, label, sub ? el('small', { text: sub }) : null), control);
  }

  render() {
    if (this.titleEl) this.titleEl.textContent = G.t?.('settings.title') || 'Settings';
    if (this.resetBtn) this.resetBtn.textContent = G.t?.('settings.reset_binds') || 'Reset key bindings';
    if (this.doneBtn) this.doneBtn.textContent = G.t?.('settings.done') || 'Done';
    for (const t of this.tabsEl.children) {
      t.classList.toggle('active', t.dataset.tab === this.tab);
      t.textContent = G.t?.(`settings.tabs.${t.dataset.tab}`) || t.dataset.tab;
    }
    this.resetBtn.classList.toggle('hidden', this.tab !== 'controls');
    const b = clear(this.bodyEl);
    const S = G.settings;

    if (this.tab === 'account') {
      const user = G.auth?.getCurrentUser?.();
      const isDc = user?.discord && user.discord.connected;

      const card = el('div', { class: 'settings-account-card' });
      card.innerHTML = `
        <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 20px; padding: 16px; background: rgba(0,0,0,0.35); border: 1px solid #856d3a; border-radius: 4px;">
          <div style="width: 58px; height: 58px; border-radius: 50%; overflow: hidden; border: 2px solid #d4af37; flex-shrink: 0; background: #161b22; display: flex; align-items: center; justify-content: center;">
            ${user?.discord?.avatar 
              ? `<img src="${user.discord.avatar}" alt="Discord Avatar" style="width: 100%; height: 100%; object-fit: cover;" />`
              : `<span style="font-size: 26px; font-weight: bold; color: #f5cd70;">${(user?.username || 'U')[0].toUpperCase()}</span>`
            }
          </div>
          <div style="flex: 1;">
            <div style="font-family: 'Cinzel', serif; font-size: 17px; font-weight: 700; color: #f5cd70;">
              ${user?.discord?.globalName || user?.username || 'Nicht angemeldet'}
            </div>
            <div style="font-size: 12.5px; color: #8b949e; margin-top: 3px;">
              ${isDc ? `<span style="color: #7983f5; font-weight: 600;">@${user.discord.username}</span> · ` : ''}Reichs-Rolle: <b>${user?.role || 'Gast'}</b>
            </div>
            <div style="font-size: 11px; color: #6e7681; margin-top: 3px;">
              ${isDc ? `Discord Snowflake-ID: <code>${user.discord.id}</code>` : 'Lokales Profil / Gast-Sitzung'}
            </div>
          </div>
          ${user ? `
            <button class="btn small" id="btn-edit-displayname" style="padding: 4px 10px; font-size: 11.5px; border-color: #856d3a;">
              ✏️ Name ändern
            </button>
          ` : ''}
        </div>

        <div style="padding: 16px; background: rgba(88, 101, 242, 0.08); border: 1px solid rgba(88, 101, 242, 0.35); border-radius: 4px; margin-bottom: 16px;">
          <div style="font-family: 'Cinzel', serif; font-size: 13.5px; font-weight: 700; color: #dee0fc; margin-bottom: 6px; display: flex; align-items: center; gap: 8px;">
            <span>${isDc ? '✓ Mit Discord verknüpft' : 'Keine Discord-Verknüpfung'}</span>
          </div>
          <p style="font-size: 12px; font-family: 'Georgia', serif; color: #c9d1d9; line-height: 1.45; margin: 0 0 14px 0;">
            ${isDc 
              ? 'Deine Spielstände und Heldenfortschritte sind fest an deine Discord-ID gebunden. Sie stehen dir automatisch bereit, sobald du dich mit diesem Discord-Account anmeldest.'
              : 'Verknüpfe dein Konto mit Discord, um dein Profilbild anzuzeigen und deine Spielstände accountgebunden und verlustfrei zu sichern.'
            }
          </p>
          <div style="display: flex; gap: 10px; align-items: center;">
            ${isDc ? `
              <button class="btn danger small" id="btn-settings-unlink-dc">Discord trennen</button>
            ` : `
              <button class="btn primary small" id="btn-settings-link-dc" style="background: #5865F2; border-color: #7983f5;">Mit Discord verbinden</button>
            `}
            ${user ? `<button class="btn small" id="btn-settings-logout" style="margin-left: auto;">Abmelden</button>` : ''}
          </div>
        </div>
      `;

      card.querySelector('#btn-edit-displayname')?.addEventListener('click', () => {
        const current = user?.username || 'Admin';
        const next = prompt('Neuen Herrscher- / Benutzernamen eingeben:', current);
        if (next && next.trim() && next.trim() !== current) {
          const trimmed = next.trim();
          user.username = trimmed;
          if (G.auth?.updateProfile) {
            G.auth.updateProfile(user.id, { username: trimmed });
          } else {
            G.auth?._saveUsers?.();
            G.auth?._saveSession?.();
          }
          G.events?.emit?.('user:updated', user);
          G.ui?.toast?.(`Benutzername erfolgreich auf "${trimmed}" geändert!`, 3.0);
          this.render();
          G.authDialog?.renderBadge?.();
        }
      });

      card.querySelector('#btn-settings-unlink-dc')?.addEventListener('click', () => {
        if (confirm(`Discord-Konto wirklich trennen? Deine Spielstände bleiben sicher unter deiner Discord-ID gespeichert.`)) {
          G.auth?.unlinkDiscord(user.id);
          this.render();
        }
      });

      card.querySelector('#btn-settings-link-dc')?.addEventListener('click', () => {
        G.authDialog?.open('login');
      });

      card.querySelector('#btn-settings-logout')?.addEventListener('click', () => {
        G.auth?.logout();
        this.render();
      });

      b.append(card);
    } else if (this.tab === 'graphics') {
      b.append(
        this.row(
          G.t?.('settings.graphics.quality_preset') || 'Quality preset',
          G.t?.('settings.graphics.quality_desc') || 'Low · Medium · High — applied instantly',
          segmented(
            [
              { value: 'low', label: G.t?.('settings.graphics.low') || 'Low' },
              { value: 'medium', label: G.t?.('settings.graphics.medium') || 'Medium' },
              { value: 'high', label: G.t?.('settings.graphics.high') || 'High' }
            ],
            () => G.quality.name,
            (v) => G.quality.set(v)
          )
        ),
        this.row(
          G.t?.('settings.graphics.show_fps') || 'Show FPS',
          G.t?.('settings.graphics.show_fps_desc') || 'Frame rate counter in the corner',
          toggle('', () => S.get('showFps'), (v) => S.set('showFps', v))
        ),
        this.row(
          G.t?.('settings.graphics.screen_shake') || 'Screen shake',
          G.t?.('settings.graphics.screen_shake_desc') || 'Camera shake and punch strength',
          this.slider(() => S.get('screenShake'), (v) => S.set('screenShake', v))
        ),
        this.row(
          G.t?.('settings.graphics.brightness') || 'Brightness',
          G.t?.('settings.graphics.brightness_desc') || 'Raise it if dungeons and rifts look too dark',
          this.slider(() => S.get('brightness') ?? 1, (v) => { S.set('brightness', v); G.post?.setBrightness?.(v); }, { min: 0.6, max: 1.6, step: 0.05, id: 'set-brightness' })
        ),
        this.row(
          G.t?.('settings.graphics.auto_res') || 'Automatic resolution',
          G.t?.('settings.graphics.auto_res_desc') || 'Draws fewer pixels while the game runs too slowly',
          toggle('', () => S.get('autoResolution') !== false, (v) => S.set('autoResolution', v))
        ),
        this.row(
          G.t?.('settings.graphics.render_scale') || 'Render scale',
          G.t?.('settings.graphics.render_scale_desc') || 'Lower renders fewer pixels: faster on weak GPUs, softer image',
          this.slider(() => S.get('renderScale') ?? 1, (v) => { S.set('renderScale', v); this._resizeSoon(); }, { min: 0.5, max: 1, step: 0.05, id: 'set-renderscale' })
        ),
      );
    } else if (this.tab === 'audio') {
      for (const bus of BUSES) {
        const busLabel = G.t?.(`settings.audio.${bus.id}`) || bus.label;
        b.append(this.row(busLabel, null, this.slider(() => S.get('volume.' + bus.id), (v) => { S.set('volume.' + bus.id, v); G.audio.setVolume(bus.id, v); })));
      }
    } else if (this.tab === 'gameplay') {
      b.append(
        this.row(
          G.t?.('settings.language') || 'Language / Sprache',
          G.t?.('settings.language_desc') || 'Sprache der Benutzeroberfläche & Texte',
          segmented(
            [
              { value: 'de', label: G.t?.('settings.language_de') || 'Deutsch' },
              { value: 'en', label: G.t?.('settings.language_en') || 'English' },
            ],
            () => G.i18n?.getLocale?.() || S.get('language') || 'de',
            (v) => {
              G.i18n?.setLocale?.(v);
              S.set('language', v);
              this.render();
            }
          )
        ),
        this.row(
          G.t?.('settings.gameplay.wasd') || 'WASD movement',
          G.t?.('settings.gameplay.wasd_desc') || 'Move with the keyboard, relative to the camera',
          toggle('', () => S.get('wasd'), (v) => S.set('wasd', v))
        ),
        this.row(
          G.t?.('settings.gameplay.camera_view') || 'Camera view',
          G.t?.('settings.gameplay.camera_view_desc') || 'Isometric or third person (F5)',
          segmented(
            [
              { value: 'iso', label: G.t?.('settings.gameplay.camera_iso') || 'Isometric' },
              { value: 'third', label: G.t?.('settings.gameplay.camera_third') || 'Third person' },
            ],
            () => G.cam?.view || S.get('cameraView') || 'iso',
            (v) => { if (G.cam) G.cam.setView(v, { announce: false }); else S.set('cameraView', v); }
          )
        ),
        this.row(
          G.t?.('settings.gameplay.tp_mouse_look') || 'Camera follows the mouse (third person)',
          G.t?.('settings.gameplay.tp_mouse_look_desc') || 'Captures the mouse; Alt or Esc releases it',
          toggle('', () => S.get('tpMouseLook') !== false, (v) => S.set('tpMouseLook', v))
        ),
        this.row(
          G.t?.('settings.gameplay.mouse_sensitivity') || 'Mouse sensitivity',
          G.t?.('settings.gameplay.mouse_sensitivity_desc') || 'How fast the camera follows the mouse',
          this.slider(() => S.get('mouseSensitivity') ?? 1, (v) => S.set('mouseSensitivity', v), { min: 0.3, max: 2.5, step: 0.05, id: 'set-mousesens' })
        ),
        this.row(
          G.t?.('settings.gameplay.damage_numbers') || 'Damage numbers',
          G.t?.('settings.gameplay.damage_numbers_desc') || 'Floating numbers when hitting or being hit',
          toggle('', () => S.get('damageNumbers'), (v) => S.set('damageNumbers', v))
        ),
        this.row(
          G.t?.('settings.gameplay.loot_filter') || 'Loot filter',
          G.t?.('settings.gameplay.loot_filter_desc') || 'Hide common items on the ground (toggle in game with Z)',
          toggle('', () => S.get('lootFilter'), (v) => S.set('lootFilter', v))
        ),
        this.row(
          'Dungeon-Erneuerung (Reset)',
          'Dungeon-Truhen, Geheimräume und Bosse erneuern sich nach Ablauf der Abklingzeit.',
          segmented(
            [
              { value: 0, label: 'Sofort' },
              { value: 15, label: '15 Min' },
              { value: 30, label: '30 Min' },
              { value: 60, label: '60 Min' },
            ],
            () => S.get('dungeonResetTimer') ?? 15,
            (v) => S.set('dungeonResetTimer', Number(v))
          )
        ),
      );
    } else {
      b.append(el('div', { class: 'hint', text: G.t?.('settings.controls.hint') || 'Click a binding, then press a key — or click the glowing box with the mouse button you want. Esc or a click elsewhere cancels. Taking a key another action uses swaps the two.' }));
      if (this.swapNote) b.append(el('div', { class: 'swapnote', id: 'bind-swapnote', text: G.t?.('settings.controls.swapped', { text: this.swapNote.text }) || ('Swapped: ' + this.swapNote.text) }));
      let group = null;
      for (const a of ACTIONS) {
        if (a.group !== group) {
          group = a.group;
          const grpLabel = G.t?.(`settings.controls.groups.${group}`) || group;
          b.append(el('div', { class: 'grp', text: grpLabel }));
        }
        const actionLabel = G.t?.(`settings.controls.actions.${a.id}`) || a.label;
        const label = (S.data.keybinds[a.id] || []).map(keyLabel).join(' / ') || '—';
        const btn = el('button', { class: 'bind', id: 'bind-' + a.id, text: label });
        if (this.swapNote && this.swapNote.ids.includes(a.id)) btn.classList.add('swapped');
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (G.input.captureJustEnded) return; // trailing click of a mouse button that was just bound here
          G.input.cancelCapture();
          for (const x of this.bodyEl.querySelectorAll('.bind.wait')) x.classList.remove('wait');
          btn.classList.add('wait');
          btn.textContent = G.t?.('settings.controls.press_key') || 'Press key / click…';
          btn.title = G.t?.('settings.controls.press_key_title') || 'Press a key, or click this box with the mouse button to bind. Esc or a click elsewhere cancels.';
          // capture on the next tick so this click is not taken as the binding; mouse buttons only count when
          // pressed on this box — a click anywhere else (Done, ×, tabs, veil) just cancels
          setTimeout(() => {
            if (!btn.isConnected || !G.ui.isOpen('settings')) return;
            G.input.captureNext((code) => {
              this.swapNote = null;
              if (code !== 'Escape' || a.id === 'pause') {
                const moved = S.bind(a.id, code) || [];
                if (moved.length) {
                  const movedTexts = moved.map((m) => {
                    const actName = G.t?.(`settings.controls.actions.${m.id}`) || labelOf(m.id);
                    const kName = m.codes.map(keyLabel).join(' / ') || '—';
                    return G.t?.('settings.controls.moved_to', { action: actName, key: kName }) || `${actName} moved to ${kName}`;
                  });
                  this.swapNote = { ids: [a.id, ...moved.map((m) => m.id)], text: movedTexts.join(' · ') };
                }
              }
              this.render();
            }, {
              mouseTarget: btn,
              // restore just this box: re-rendering the list here would remove the element the cancelling click
              // landed on (e.g. another binding), and that click would then be lost
              onCancel: () => { btn.classList.remove('wait'); btn.textContent = label; btn.title = ''; },
            });
          }, 0);
        });
        b.append(this.row(actionLabel, null, btn));
      }
    }
  }

  /** Render-scale changes resize the drawing buffer: debounce so dragging the slider does not rebuild every step. */
  _resizeSoon() {
    clearTimeout(this._rsT);
    this._rsT = setTimeout(() => G.engine?.resize?.(), 150);
  }

  slider(get, set, o = {}) {
    const val = el('span', { text: '' });
    const r = el('input', { type: 'range', min: o.min ?? 0, max: o.max ?? 1, step: o.step ?? 0.01, value: get() });
    if (o.id) r.id = o.id;
    const sync = () => { val.textContent = Math.round(r.value * 100) + '%'; };
    r.addEventListener('input', () => { set(parseFloat(r.value)); sync(); });
    sync();
    return el('div', { class: 'vol' }, r, val);
  }
}
