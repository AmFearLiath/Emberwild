# Vaelith Audio — Soundtrack Register

This document tracks the location themes, their compositional identity and the migration from the
previous procedural-only arrangements to the new hybrid soundtrack system.

## Design rules

- All music continues to use the existing Web Audio / DSP synthesis engine.
- No external MP3, OGG or WAV soundtrack assets are introduced.
- The previous area themes are not deleted; their area keys remain stable so existing world and
  portal calls continue to work.
- Each location now has its own authored chord progression set, a fixed phrase order and a recurring composed lead motif.
- Pad timbres, detuning, attack envelopes and drone waveforms now vary by location; ambience, intensity layers, ornaments and combat escalation remain procedural.
- Existing one-shot instruments, mixer buses, crossfades, stingers and ambience remain available.
- A location's composition loops through its fixed phrase sequence while procedural layers keep
  the result alive and responsive.

## Location soundtrack mapping

| Location / area key | Previous soundtrack | New composed identity | Musical direction | Integration |
|---|---|---|---|---|
| Title — `title` | Shared title/ending motif with randomized progression | **The First Resonance** | Slow, mysterious, welcoming; bell-led motif and spacious minor atmosphere | Active |
| Village — `town` | Procedural Dorian theme with sparse plucked accompaniment | **Hearthlight** | Warm, safe, lived-in; plucked-string motif, soft triangular pads and gentle pulse | Active |
| Greyfields — `greyfields` | Procedural Phrygian dark-ambient theme | **Where the Wind Remembers** | Open, lonely, windswept; airy flute motif, sine-like pads and uneasy harmony | Active |
| Bell Tower — `belltower` | Procedural Aeolian theme with random bell tolls | **The Hollow Bell** | Hollow, solemn, decaying; measured bell phrases and long resonance | Active |
| Catacombs — `catacombs` | Procedural harmonic-minor theme with echo | **Below the Last Light** | Claustrophobic, ancient, subterranean; breathy motif and dark harmonic movement | Active |
| Cistern — `cistern` | Alias of the Catacombs theme | **The Drowned Archive** | Submerged, suspended, watery; delicate plucked motif, rounded sine pads and slow attacks | Active |
| Hollow — `hollow` | Procedural Phrygian-dominant theme with forge percussion | **Ember Beneath the Stone** | Molten, restless, subterranean; angular motif and metallic pulse | Active |
| Ash Throne — `ashthrone` | Procedural Phrygian-dominant war theme | **Crown of Cinders** | Oppressive, regal, threatening; low-register flute motif and forceful escalation | Active |
| Rift — `rift` | Procedural whole-tone warped theme | **The Unmaking** | Unstable, alien, disorienting; angular bell motif and warped pitch movement | Active |
| Ending — `ending` | Shared title/ending motif with randomized progression | **A World Reawakened** | Hopeful, reflective, emotionally resolving; broad flute-led motif and major harmony | Active |

## What changed in code

| File | Change |
|---|---|
| `src/audio/music.js` | Added a distinct, authored four-part chord progression set for every location; the location's own progressions are now used instead of the legacy shared theme progressions. |
| `src/audio/music.js` | Every location now has a fixed 8-bar phrase order and a recurring full lead motif, rather than relying on occasional randomized fragments. |
| `src/audio/music.js` | Lead motifs and quiet callbacks use each location's own notes, selected bell/flute/plucked-string voice and individual level. |
| `src/audio/music.js` | Added per-area pad waveforms, detuning, attack times and drone oscillator character to give each location a different instrumental texture. |
| `src/audio/music.js` | Existing procedural pads, drones, reverb, percussion, combat intensity and boss layers remain active around the composed score. |
| `src/audio/recipes/music.js` | No changes; existing synthesized instrument recipes are reused. |
| `src/audio/catalog.js` | No changes; area music is still generated live by the music engine and does not need new catalog IDs. |
| `src/audio/ambience.js` | No changes; location ambience remains separate and continues to layer under music. |

## Replacement history

| Date | Location | Replaced | Replaced with | Status |
|---|---|---|---|---|
| 2026-12-12 | All listed locations | Shared legacy chord progressions and sparse/randomized lead fragments | Location-specific chord progressions, recurring lead motifs and varied instrumental timbres | Integrated in code; listening QA pending |

## Validation checklist

- [ ] Listen to every area in `tools/audio-lab.html` or the in-game audio test flow.
- [ ] Verify crossfades between all area themes.
- [ ] Verify intensity layers and boss phases remain responsive.
- [ ] Verify title and ending motifs feel related without being identical.
- [ ] Verify Cistern is audibly distinct from Catacombs.
- [ ] Adjust levels and motif timing after listening tests.
- [ ] Update this register whenever a location theme or ambience cue is replaced.

## Important implementation note

The new compositions are not exported recordings. They are score definitions interpreted by the existing
synthesizer at runtime. This keeps them lightweight, responsive to combat intensity and consistent with
the existing audio identity. The **Active** status means the new composition profile is connected to the
area theme in code; it does not mean that listening QA has been completed.
