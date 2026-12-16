/**
 * VAELITH – THE FRACTURED VEIL
 * Community & Mithelfen-Bereich (#/contribute)
 *
 * Präsentiert alle Bereiche, in denen Mitwirkende gesucht werden, und bietet
 * sowohl Direkt-Einstiege in die Demo-Werkzeuge als auch eine interaktive
 * Content-Entwurf-Werkbank zum sofortigen Loslegen.
 */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

const GITHUB_REPO = 'https://github.com/AmFearLiath/Emberwild';

export const CONTRIBUTE_AREAS = [
  {
    id: 'quests',
    icon: '📜',
    title: 'Quests & Dialoge',
    need: 'Dringend gesucht',
    hot: true,
    desc: 'Schreibe Haupt- und Nebenquests, unerwartete Wegesfunde, Dorfgespräche, moralische Entscheidungen und geheime Entdeckungen für Hallstein, die Wendelauen und Uldrun.',
    tags: ['Hauptgeschichte', 'Nebenquests', 'NPC-Dialoge', 'Auslöser & Funde'],
    toolHref: '#/archives/quests',
    toolLabel: '📖 Bestehende Quests ansehen',
    fields: [
      { id: 'region', label: 'Gebiet / Dorf / Provinz', placeholder: 'z. B. Hallstein, Lindenwend, Uldrun-Stille Station' },
      { id: 'trigger', label: 'Auslöser (NPC, Fund, Gegner, Errungenschaft)', placeholder: 'z. B. Brief an einer verlassenen Feuerstelle' },
      { id: 'summary', label: 'Ablauf & Zielschritte', type: 'textarea', placeholder: '1. Fund untersuchen\n2. Mit Dorfbewohner sprechen\n3. Spur in den Wendelauen folgen …' },
      { id: 'reward', label: 'Belohnung / Freischaltung', placeholder: 'z. B. Neues Gebäude, Rezept, 250 Gold, Lore-Eintrag' },
    ],
  },
  {
    id: 'dungeons',
    icon: '🕯️',
    title: 'Dungeons & Begegnungen',
    need: 'Offen',
    hot: true,
    desc: 'Entwirf atmosphärische Katakomben, Rätselkammern, Fallen-Korridore, Wellen-Begegnungen und Boss-Arenen — direkt testbar im Browser-Dungeon-Editor.',
    tags: ['Grundrisse', 'Boss-Mechaniken', 'Fallen & Rätsel', '10 Themen'],
    toolHref: '#/architect/dungeons',
    toolLabel: '🕯️ Dungeon-Editor Demo öffnen',
    fields: [
      { id: 'theme', label: 'Dungeon-Thema', placeholder: 'z. B. Vergessene Gruft, Glutschächte, Versunkenes Archiv' },
      { id: 'level', label: 'Empfohlene Stufe & Größe', placeholder: 'z. B. Stufe 12–16 · 5 Kammern + Bossraum' },
      { id: 'summary', label: 'Raumabfolge, Gegner & Boss-Idee', type: 'textarea', placeholder: 'Beschreibe Kammern, besondere Mechaniken, Geheimräume und den Bosskampf …' },
      { id: 'reward', label: 'Boss-Beute & Besonderheit', placeholder: 'z. B. Einzigartiges Artefakt, Resonanzstein, Bauplan' },
    ],
  },
  {
    id: 'buildings',
    icon: '🏗️',
    title: 'Gebäude & 3D-Architektur',
    need: 'Offen',
    hot: false,
    desc: 'Konstruiere Wohnhäuser, Handwerkshöfe, Wachtürme, Markthallen, Brücken und Monumente für Hallstein und die Provinzen mit unserem modularen 3D-Studio.',
    tags: ['3D-Baupläne', 'EWB1-Code', 'Dorf- & Provinzstile', 'Arbeitsplätze'],
    toolHref: '#/architect/buildings',
    toolLabel: '🏗️ 3D-Gebäudeeditor öffnen',
    fields: [
      { id: 'category', label: 'Gebäude-Kategorie', placeholder: 'z. B. Handwerk, Wohnen, Verteidigung, Natur, Monument' },
      { id: 'code', label: 'EWB1-Bauplan-Code (optional aus dem 3D-Studio)', placeholder: 'EWB1:… (oder leer lassen für reines Konzept)' },
      { id: 'summary', label: 'Funktion, Ausbaustufen & NPC-Arbeitsplätze', type: 'textarea', placeholder: 'Stufe 1: …\nStufe 2: …\nStufe 3: …' },
      { id: 'reward', label: 'Ressourcen-Ertrag / Helden-Bonus', placeholder: 'z. B. +12 Stein/Zyklus, +5% Rüstung' },
    ],
  },
  {
    id: 'music',
    icon: '🎼',
    title: 'Musik & Audio-Design',
    need: 'Gesucht',
    hot: true,
    desc: 'Komponiere Tag-/Nacht-Melodien, dynamische Kampf-Ebenen, Boss-Themen oder stimmungsvolle Umgebungsgeräusche für unser prozedurales Browser-Audio-Studio.',
    tags: ['4 Kampf-Schichten', 'Dorf & Tiefen', 'Boss-Themen', 'Soundeffekte'],
    toolHref: '#/architect/audio',
    toolLabel: '🎼 Audio-Studio Demo anhören',
    fields: [
      { id: 'place', label: 'Einsatzort / Szene', placeholder: 'z. B. Uldrun Marktplatz (Nacht) oder Bosskampf Nereth' },
      { id: 'mood', label: 'Stimmung, Tempo (BPM) & Instrumente', placeholder: 'z. B. Geheimnisvoll, 86 BPM, Harfe, tiefe Streicher, Glasglocken' },
      { id: 'summary', label: 'Aufbau der 4 Schichten (Ruhe → Höhepunkt)', type: 'textarea', placeholder: 'Stufe 0 (Ruhe): …\nStufe 1 (Spannung): …\nStufe 2 (Kampf): …\nStufe 3 (Höhepunkt): …' },
      { id: 'reward', label: 'Referenz / MIDI / Link (optional)', placeholder: 'Optionaler Link zu Hörprobe oder Noten-Entwurf' },
    ],
  },
  {
    id: 'story',
    icon: '📖',
    title: 'Geschichte, Story & Welt-Lore',
    need: 'Dringend gesucht',
    hot: true,
    desc: 'Erweitere die Chronik zweier Welten: Tagebücher, Inschriften, Sagen der Dörfer, Geschichte von König Ulrek, dem Orden der Stille und den fünf Vaelith-Fäden.',
    tags: ['Chronik', 'Tagebücher & Bücher', 'Fraktionen', 'Weltgeschichte'],
    toolHref: '#/archives/lore',
    toolLabel: '📜 Lore-Archiv lesen',
    fields: [
      { id: 'thread', label: 'Themenfaden / Epoche', placeholder: 'z. B. Der Große Bruch, Orden der Stille, Uldrun-Lieder' },
      { id: 'format', label: 'Format', placeholder: 'z. B. Buch-Fund, Inschrift, Dorf-Legende, Charakter-Biografie' },
      { id: 'summary', label: 'Text / Entwurf der Geschichte', type: 'textarea', placeholder: 'Schreibe hier deinen Lore-Text, Dialogauszug oder deine Story-Idee …' },
      { id: 'reward', label: 'Fundort im Spiel', placeholder: 'z. B. Keller unter der Kirche, Bibliothek in Hallstein' },
    ],
  },
  {
    id: 'items',
    icon: '⚔️',
    title: 'Items, Ausrüstung & Ressourcen',
    need: 'Offen',
    hot: false,
    desc: 'Erschaffe einzigartige Waffen, Rüstungssets, Artefakte, Rezepte, Tränke, Handwerksmaterialien und Reittier-Ausrüstung mit stimmigen Geschichten.',
    tags: ['Waffen & Rüstungen', 'Set-Boni', 'Rezepte', 'Tier-Ausrüstung'],
    toolHref: '#/archives/items',
    toolLabel: '⚔️ Item-Katalog durchstöbern',
    fields: [
      { id: 'slot', label: 'Item-Typ & Rarität', placeholder: 'z. B. Zweihandwaffe / Legendär · oder Rezept / Selten' },
      { id: 'stats', label: 'Werte & Spezialeffekt', placeholder: 'z. B. +42 Schaden, +12% Feuerschaden, löst Glutwelle bei Krit aus' },
      { id: 'summary', label: 'Hintergrundgeschichte & Herkunft', type: 'textarea', placeholder: 'Woher stammt der Gegenstand? Welcher Boss, welche Quest oder welches Rezept schaltet ihn frei?' },
      { id: 'reward', label: 'Herstellungskosten / Droppool', placeholder: 'z. B. 12 Eisen, 6 Essenz, Drop bei Solvar' },
    ],
  },
  {
    id: 'economy',
    icon: '⚖️',
    title: 'Wirtschaftsmanagement & Balance',
    need: 'Gesucht',
    hot: false,
    desc: 'Hilf uns bei Produktionsketten, Siedlungsmoral, Handelsrouten zwischen Oberwelt und Uldrun, Arbeiter-Rängen, Forschungskosten und Endgame-Fortschritt.',
    tags: ['Produktionsketten', 'Handel & Preise', 'Siedlungsmoral', 'Progression'],
    toolHref: '#/spiel/bauen',
    toolLabel: '🏰 Siedlungssystem ansehen',
    fields: [
      { id: 'system', label: 'Betroffenes System', placeholder: 'z. B. Rohstoff-Zyklen, Handel, Forschungskosten, Garnison-Unterhalt' },
      { id: 'problem', label: 'Beobachtung / Ziel', placeholder: 'z. B. Essenz im Mittelspiel zu knapp / Holz-Überschuss ab Stufe 15' },
      { id: 'summary', label: 'Konkreter Zahlen- oder Mechanik-Vorschlag', type: 'textarea', placeholder: 'Beschreibe deinen Vorschlag für Produktionsraten, neue Abnehmer oder Handelsmechaniken …' },
      { id: 'reward', label: 'Erwartete Auswirkung auf das Spielgefühl', placeholder: 'z. B. Spannendere Entscheidungen beim Dorfausbau' },
    ],
  },
  {
    id: 'art',
    icon: '🎨',
    title: 'Grafiken, 3D-Modelle & Animationen',
    need: 'Dringend gesucht',
    hot: true,
    desc: 'Gestalte Blender-Modelle (.glb), PBR-Texturen, Item-Icons, Charakter-Porträts, neue Bosse, Monster, Reittiere oder flüssige Kampf- und Alltagsanimationen.',
    tags: ['Blender (.glb)', 'Texturen', '2D-Icons & Art', 'Rigging & Animation'],
    toolHref: '#/spiel/bosse',
    toolLabel: '👹 Aktuelle Bosse & Stil ansehen',
    fields: [
      { id: 'assetType', label: 'Asset-Art', placeholder: 'z. B. 3D-Gebäude (.glb), Boss-Modell, Icon-Set, Animation, Bodentextur' },
      { id: 'style', label: 'Stil / Zielobjekt & Polycount', placeholder: 'z. B. Low-to-Mid-Poly Dark Fantasy, PBR 1024px, passend zu Hallstein' },
      { id: 'summary', label: 'Beschreibung & geplante Animationen / Details', type: 'textarea', placeholder: 'Welche Details, Texturen oder Animationen (Idle, Walk, Attack, Death) planst du?' },
      { id: 'reward', label: 'Portfolio / Vorschau-Link (optional)', placeholder: 'z. B. GitHub, ArtStation, Sketchfab oder Google Drive' },
    ],
  },
  {
    id: 'qa',
    icon: '🧭',
    title: 'Testing, QA & Übersetzung',
    need: 'Immer willkommen',
    hot: false,
    desc: 'Teste neue Quests, Bosse, Balancings und UI-Dialoge, melde Fehler sauber reproduzierbar oder hilf bei der deutschen & englischen Lokalisierung.',
    tags: ['Playtesting', 'Fehlerberichte', 'DE / EN Texte', 'Barrierefreiheit'],
    toolHref: 'play.html',
    toolLabel: '⚔️ Direkt ins Spiel & testen',
    fields: [
      { id: 'area', label: 'Bereich / Ort im Spiel', placeholder: 'z. B. Forschungslabor (U), Wendelauen Emergenz, Portal' },
      { id: 'severity', label: 'Art der Rückmeldung', placeholder: 'z. B. Bug, Übersetzung, Balancing-Feedback, UI-Verbesserung' },
      { id: 'summary', label: 'Schritte zur Reproduktion / Textvorschlag', type: 'textarea', placeholder: 'Was genau ist passiert? Wie lässt es sich nachstellen?' },
      { id: 'reward', label: 'Browser / Gerät (optional)', placeholder: 'z. B. Chrome Desktop 1920×1080' },
    ],
  },
];

export class VaelithContributeController {
  constructor(portalApp) {
    this.portal = portalApp;
    this.selectedAreaId = 'quests';
    this.format = 'markdown'; // 'markdown' | 'json'
  }

  render() {
    const area = CONTRIBUTE_AREAS.find((a) => a.id === this.selectedAreaId) || CONTRIBUTE_AREAS[0];
    return `
      <div class="v-contrib-page">
        <section class="vs-page-hero" style="min-height:390px;">
          <div class="vs-page-hero-bg" style="background-image:url('assets/portal/weave.jpg');"></div>
          <div class="vs-page-hero-inner">
            <div class="vs-crumbs"><a href="#/awakening">Portal</a><span>›</span><span class="vs-crumb-curr">Mithelfen & Mitgestalten</span></div>
            <div class="v-eyebrow">COMMUNITY-WERKSTATT · WIR SUCHEN MITBAUER</div>
            <h1 class="vs-page-title">Werde Teil von Emberwild</h1>
            <p class="vs-page-lead">
              Emberwild wächst durch Leidenschaft für handgemachte Welten. Wähle deinen Bereich, probiere unsere Browser-Editoren direkt ohne Berechtigung aus oder verfasse unten sofort deinen ersten Content-Entwurf.
            </p>
            <div class="vs-cta-row" style="margin-top:18px;">
              <a href="#v-contrib-workbench-sec" class="v-btn-launch" style="text-decoration:none;" onclick="document.getElementById('v-contrib-workbench-sec')?.scrollIntoView({behavior:'smooth'}); return false;">
                <span>✍️</span><span>Direkt Content entwerfen</span>
              </a>
              <a href="#/architect" class="vs-btn-ghost">🏛️ Zu den Browser-Editoren</a>
              <a href="${GITHUB_REPO}" target="_blank" rel="noopener" class="vs-btn-ghost">🐙 GitHub-Repository</a>
            </div>
          </div>
        </section>

        <section class="vs-section">
          <div class="v-container">
            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">NEUN BEREICHE · SOFORT STARTKLAR</div>
              <h2 class="v-title-monumental v-title-compact">Wo wir deine Unterstützung suchen</h2>
              <p class="v-lead-text">Klicke bei einem beliebigen Bereich auf „Entwurf starten“, um die passende Vorlage in der Werkbank unten zu laden — oder öffne direkt das zugehörige Werkzeug.</p>
            </div>

            <div class="v-contrib-grid">
              ${CONTRIBUTE_AREAS.map((a) => `
                <article class="v-contrib-card ${a.id === this.selectedAreaId ? 'selected' : ''}" data-contrib-card="${a.id}">
                  <div class="v-contrib-card-top">
                    <div class="v-contrib-icon">${a.icon}</div>
                    <span class="v-contrib-need ${a.hot ? 'hot' : ''}">${esc(a.need)}</span>
                  </div>
                  <h3>${esc(a.title)}</h3>
                  <p>${esc(a.desc)}</p>
                  <div class="v-contrib-tags">
                    ${a.tags.map((tag) => `<span>${esc(tag)}</span>`).join('')}
                  </div>
                  <div class="v-contrib-actions">
                    <button type="button" class="v-btn-launch" data-pick-contrib="${a.id}" style="padding:8px 13px; font-size:12px;">
                      <span>✍️</span><span>Entwurf starten</span>
                    </button>
                    <a href="${a.toolHref}" class="vs-btn-ghost" style="padding:7px 12px; font-size:12px;">${a.toolLabel}</a>
                  </div>
                </article>
              `).join('')}
            </div>
          </div>
        </section>

        <section class="vs-section vs-band" id="v-contrib-workbench-sec">
          <div class="v-container">
            <div class="v-section-head v-section-head-compact">
              <div class="v-eyebrow">INTERAKTIVE CONTENT-WERKBANK · KEIN KONTO NÖTIG</div>
              <h2 class="v-title-monumental v-title-compact">Inhalt direkt erstellen & einreichen</h2>
              <p class="v-lead-text">Fülle die strukturierte Vorlage aus. Rechts wird automatisch ein sauber formatierter Beitrag (Markdown oder JSON) erstellt, den du kopieren, speichern oder direkt auf GitHub einreichen kannst.</p>
            </div>

            <div class="v-contrib-workbench" id="v-contrib-workbench">
              <div class="v-cw-form">
                <div class="v-cw-row">
                  <div class="v-cw-field">
                    <label for="vcw-area">Bereich wählen</label>
                    <select id="vcw-area">
                      ${CONTRIBUTE_AREAS.map((a) => `<option value="${a.id}" ${a.id === area.id ? 'selected' : ''}>${a.icon} ${esc(a.title)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="v-cw-field">
                    <label for="vcw-author">Dein Name / Discord-Tag</label>
                    <input id="vcw-author" type="text" placeholder="z. B. Liath / @name" value="${esc(this.portal?.currentUser?.displayName || this.portal?.currentUser?.username || '')}" />
                  </div>
                </div>

                <div class="v-cw-field">
                  <label for="vcw-title">Titel deines Beitrags</label>
                  <input id="vcw-title" type="text" placeholder="Kurzer, prägnanter Titel für deine Idee …" />
                </div>

                <div id="vcw-dynamic-fields">
                  ${this._renderDynamicFields(area)}
                </div>
              </div>

              <div class="v-cw-preview-wrap">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                  <strong style="font-family:var(--v-font-display); font-size:12px; letter-spacing:0.14em; color:var(--v-pale-gold); text-transform:uppercase;">Live-Vorschau</strong>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="vs-page-tab ${this.format === 'markdown' ? 'active' : ''}" data-vcw-fmt="markdown">Markdown</button>
                    <button type="button" class="vs-page-tab ${this.format === 'json' ? 'active' : ''}" data-vcw-fmt="json">JSON</button>
                  </div>
                </div>
                <pre class="v-cw-preview" id="vcw-preview"></pre>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                  <button type="button" class="vs-btn-ghost" id="vcw-copy">📋 Kopieren</button>
                  <button type="button" class="vs-btn-ghost" id="vcw-download">💾 Herunterladen</button>
                  <a href="#" target="_blank" rel="noopener" class="v-btn-launch" id="vcw-github" style="text-decoration:none; padding:10px 18px; font-size:12.5px;">
                    <span>🐙</span><span>Auf GitHub einreichen →</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  _renderDynamicFields(area) {
    return area.fields.map((f) => `
      <div class="v-cw-field">
        <label for="vcw-f-${f.id}">${esc(f.label)}</label>
        ${f.type === 'textarea'
          ? `<textarea id="vcw-f-${f.id}" data-vcw-field="${f.id}" placeholder="${esc(f.placeholder)}"></textarea>`
          : `<input id="vcw-f-${f.id}" type="text" data-vcw-field="${f.id}" placeholder="${esc(f.placeholder)}" />`}
      </div>
    `).join('');
  }

  bindEvents() {
    const areaSel = document.getElementById('vcw-area');
    const dynHost = document.getElementById('vcw-dynamic-fields');
    const previewEl = document.getElementById('vcw-preview');
    const ghLink = document.getElementById('vcw-github');
    if (!areaSel || !dynHost || !previewEl) return;

    const getArea = () => CONTRIBUTE_AREAS.find((a) => a.id === this.selectedAreaId) || CONTRIBUTE_AREAS[0];

    const buildOutput = () => {
      const area = getArea();
      const author = document.getElementById('vcw-author')?.value?.trim() || 'Community-Mitglied';
      const title = document.getElementById('vcw-title')?.value?.trim() || `Neuer Beitrag (${area.title})`;
      const values = {};
      area.fields.forEach((f) => {
        values[f.id] = document.getElementById(`vcw-f-${f.id}`)?.value?.trim() || '';
      });

      let text = '';
      if (this.format === 'json') {
        text = JSON.stringify({
          category: area.id,
          categoryLabel: area.title,
          title,
          author,
          createdAt: new Date().toISOString().slice(0, 10),
          content: values,
        }, null, 2);
      } else {
        const lines = [
          `# [${area.title}] ${title}`,
          '',
          `- **Bereich:** ${area.icon} ${area.title}`,
          `- **Autor:** ${author}`,
          '',
        ];
        area.fields.forEach((f) => {
          lines.push(`## ${f.label}`);
          lines.push(values[f.id] || '_(noch auszufüllen)_');
          lines.push('');
        });
        text = lines.join('\n');
      }
      previewEl.textContent = text;

      if (ghLink) {
        const issueTitle = encodeURIComponent(`[${area.title}] ${title}`);
        const issueBody = encodeURIComponent(text.slice(0, 3500));
        ghLink.href = `${GITHUB_REPO}/issues/new?title=${issueTitle}&body=${issueBody}`;
      }
      return { text, area, title };
    };

    const bindInputs = () => {
      document.querySelectorAll('#v-contrib-workbench input, #v-contrib-workbench textarea').forEach((inp) => {
        inp.oninput = () => buildOutput();
      });
    };

    const switchArea = (id, scrollToDesk = false) => {
      this.selectedAreaId = id;
      areaSel.value = id;
      document.querySelectorAll('[data-contrib-card]').forEach((c) => c.classList.toggle('selected', c.dataset.contribCard === id));
      dynHost.innerHTML = this._renderDynamicFields(getArea());
      bindInputs();
      buildOutput();
      if (scrollToDesk) {
        document.getElementById('v-contrib-workbench-sec')?.scrollIntoView({ behavior: 'smooth' });
        setTimeout(() => document.getElementById('vcw-title')?.focus(), 420);
      }
    };

    areaSel.onchange = () => switchArea(areaSel.value, false);
    document.querySelectorAll('[data-pick-contrib]').forEach((b) => {
      b.onclick = () => switchArea(b.dataset.pickContrib, true);
    });
    document.querySelectorAll('[data-vcw-fmt]').forEach((b) => {
      b.onclick = () => {
        this.format = b.dataset.vcwFmt;
        document.querySelectorAll('[data-vcw-fmt]').forEach((x) => x.classList.toggle('active', x === b));
        buildOutput();
      };
    });

    document.getElementById('vcw-copy')?.addEventListener('click', async () => {
      const { text } = buildOutput();
      try {
        await navigator.clipboard.writeText(text);
        this.portal?.architect?.showPortalToast?.('Beitrag in die Zwischenablage kopiert!');
      } catch (e) {
        this.portal?.architect?.showPortalToast?.('Kopieren fehlgeschlagen — bitte Text manuell kopieren.');
      }
    });

    document.getElementById('vcw-download')?.addEventListener('click', () => {
      const { text, area, title } = buildOutput();
      const ext = this.format === 'json' ? 'json' : 'md';
      const slug = title.toLowerCase().replace(/[^a-z0-9äöüß]+/gi, '-').replace(/^-|-$/g, '').slice(0, 42) || area.id;
      const blob = new Blob([text], { type: ext === 'json' ? 'application/json' : 'text/markdown' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `emberwild-${area.id}-${slug}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      this.portal?.architect?.showPortalToast?.(`Entwurf als .${ext}-Datei gespeichert.`);
    });

    bindInputs();
    buildOutput();
  }
}
