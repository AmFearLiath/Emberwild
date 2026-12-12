# Vaelith – The Fractured Veil

**Vaelith** is an evolving fantasy action-RPG and world-building project. This repository contains the browser-based game, the Vaelith web portal, its interactive world archive, a standalone 3D building studio, procedural world and settlement systems, and the supporting development tools.

The project is built around a connected world: an inhabited surface, a hidden underworld, and the living magical network that links both realms. The player explores the world, discovers its history, restores damaged resonance nodes, meets its inhabitants, and gradually changes the state of the regions.

> **Project status:** Active development. The browser version is a playable development build. Features, content, balance, and interfaces may change as the project evolves. The repository also contains systems and tools that are still being developed and should not automatically be interpreted as finished player-facing features.

---

## Contents

- [Project at a glance](#project-at-a-glance)
- [Repository components](#repository-components)
- [Run locally](#run-locally)
- [Optional application server](#optional-application-server)
- [Browser game](#browser-game)
- [Vaelith portal](#vaelith-portal)
- [World and procedural generation](#world-and-procedural-generation)
- [Quests and narrative systems](#quests-and-narrative-systems)
- [Building studio](#building-studio)
- [Game systems](#game-systems)
- [Development and validation tools](#development-and-validation-tools)
- [Project structure](#project-structure)
- [Technical overview](#technical-overview)
- [Configuration and data](#configuration-and-data)
- [Documentation](#documentation)
- [Development principles](#development-principles)

---

## Project at a glance

| Area | Description |
|---|---|
| Project | Vaelith – The Fractured Veil |
| Repository | [AmFearLiath/Emberwild](https://github.com/AmFearLiath/Emberwild) |
| Game technology | JavaScript ES modules, Three.js and WebGL |
| Portal | HTML, CSS and JavaScript ES modules |
| Rendering library | Three.js r186, stored locally in `vendor/three/` |
| World data | Procedural and authored data, including an Azgaar-derived world manifest |
| Languages | German and English in the portal and game localization |
| Local preview | Python 3 static development server |
| Optional backend | Node.js server with built-in Node modules |
| Current configuration | Development build; see `config.json` |

The repository name is retained as its GitHub identity. The project and player-facing experience are presented as **Vaelith – The Fractured Veil**.

## Repository components

The repository currently contains four closely related parts:

### 1. Browser game

The interactive 3D game is served from `play.html` and bootstrapped by `src/main.js`.

Its systems include:

- A Three.js rendering and game runtime.
- Player characters, creatures, NPCs and world interactions.
- Combat, skills, talents, items, equipment, loot and progression.
- Quests, dialogue, narrative events and character state.
- Procedural outdoor regions, settlements and dungeons.
- Day/night progression, weather, lighting, atmosphere and audio.
- Inventory, economy, crafting-related interactions and other game interfaces.
- Developer and administration interfaces.

### 2. Vaelith web portal

The repository root page, `index.html`, opens the Vaelith portal.

The portal provides:

- **The Awakening** – the introductory presentation and narrative entry point.
- **The World** – an interactive overview of the realms and regions.
- **The Archives** – a searchable knowledge archive connected to game catalogues.
- **The Architect** – the embedded 3D building studio.
- **The Sanctuary** – the player/account area and game entry point.
- German and English localization.
- Multiple visual themes and optional portal sound and atmosphere effects.

Portal navigation uses hash-based routes, for example `#/archives` and `#/architect`.

### 3. The Architect – 3D building studio

The building studio can run inside the portal without starting the main game loop.

It includes systems for:

- Modular building components and part registries.
- Multi-storey structures and configurable floor heights.
- Component placement, transforms, rotation and snapping.
- Architectural styles, material palettes and tinting.
- Blueprint metadata, bounds, statistics and validation.
- Blueprint serialization and shareable export.
- Demo access and permission-aware saving.

The studio is designed as a reusable tool rather than a single in-game construction screen.

### 4. Optional application server

`server/vaelith-server.mjs` provides the Node.js application server.

The server is responsible for capabilities such as:

- Serving approved public application files.
- Discord OAuth2 authorization-code login.
- Optional local accounts and server-side password hashing.
- Session cookies and request protection.
- Role- and permission-based access.
- Portal configuration and editorial data.
- Blueprint persistence.
- A secured bot API.

The local static preview and the application server are separate ways of running the repository. Use the application server when you need its server-backed features.

---

## Run locally

### Requirements

For the browser game and portal:

- A current desktop version of Chrome or another modern Chromium-based browser.
- WebGL support and hardware acceleration enabled.
- Python 3 for the included local development server.

For the optional application server:

- Node.js 18 or newer.
- A configured `.env` file for integrations that require secrets.

For the development scripts:

- Node.js 22 is recommended.
- Individual tools may have additional requirements; check the relevant script before running it.

### Start on Windows

Run:

```bat
start.bat
```

The script starts the local development server on port `8000` and opens the portal in the browser.

### Start on Linux or macOS

From the repository root:

```bash
chmod +x start.sh
./start.sh
```

The included server listens on `127.0.0.1:8000`.

To use another port:

```bash
PORT=9000 ./start.sh
```

Then open:

- Portal: [http://localhost:8000/](http://localhost:8000/)
- Game directly: [http://localhost:8000/play.html](http://localhost:8000/play.html)
- Administration interface: [http://localhost:8000/admin.html](http://localhost:8000/admin.html)

Replace `8000` with the selected port if you changed it.

The local preview server is implemented in `tools/serve.py`. It applies cache rules intended for development: code and data files are revalidated, while larger static assets may be cached.

### No frontend build step

The browser application uses native JavaScript ES modules and an import map. Three.js is loaded from the repository's local `vendor/three/` directory.

There is no frontend bundling step required to launch the local preview.

---

## Optional application server

The Node.js server adds backend functionality that the static preview server does not provide.

Start it from the repository root:

```bash
node server/vaelith-server.mjs
```

By default, the server uses port `8000` and binds to `127.0.0.1`. Its configuration can be supplied through environment variables and the repository's `config.json`.

### Environment configuration

Start with the example file:

```bash
cp .env.example .env
```

On Windows, copy `.env.example` to `.env` using Explorer or:

```bat
copy .env.example .env
```

Configure only the integrations you intend to use. The example file documents the available Discord, server, and database-related environment variables.

**Security rules:**

- Never commit `.env` or real credentials.
- Never expose client secrets, bot tokens, database passwords or API keys to browser code.
- Do not place secret-bearing files in a publicly served directory.
- Use HTTPS and a correctly configured public origin when deploying outside localhost.
- Review role assignments, registration policy, Discord settings and game-access policy before exposing a deployment publicly.

The server source documents its routes, storage layer, session handling and permission model. The current storage implementation uses JSON files under `server/data/`; the database configuration should not be interpreted as proof that a MySQL-backed storage adapter is already active.

---

## Browser game

The browser game is launched from `play.html`. The main bootstrap is `src/main.js`.

The game is a 3D action-RPG set in the world of Vaelith. Its development build brings together exploration, combat, character progression, regional content, quests and world interaction.

### Current system areas

- **Characters and progression:** player setup, character state, levels, attributes and progression.
- **Combat:** damage handling, status effects, projectiles, attack telegraphs and combat feedback.
- **Skills and talents:** class skill systems, skill assignment, talent progression and the Resonance Weave interface.
- **Creatures and NPCs:** creature management, AI, villagers, named characters and dialogue.
- **Items and equipment:** item catalogues, item generation, inventory, equipment, drops and rewards.
- **Quests:** authored quests, generated narrative offers, objectives, choices, conditions and follow-up stories.
- **World interaction:** interactable objects, waypoints, regional nodes, portals and other world systems.
- **Atmosphere:** day/night cycle, weather, biome palettes, lighting, particles and synthesized audio.
- **Developer support:** in-game diagnostics, debug controls and development-oriented interfaces.

The exact content and availability of individual systems can change between development revisions.

### Save data

The game uses its save system and browser storage for local development. Browser storage is tied to the browser profile and origin. Clearing site data or changing the origin can make local saves unavailable.

Do not treat local browser saves as a substitute for server-side backups.

---

## Vaelith portal

The portal is the default entry point at `index.html`.

Its main controller is `src/portal/vaelithPortal.js`. Related modules handle localization, themes, soundscape, weather effects, world-zone presentation, the archive and the building studio.

### Portal themes

The theme engine currently defines:

- **The Veil** – atmospheric, mystical and immersive.
- **The Archive** – calm, readable and information-oriented.
- **The Resonance** – energetic and focused on the magical network.
- **The Ancient** – monumental, archaic and architectural.

### The Archives

The archive reads from the game's catalogues and presents information such as:

- Items and materials.
- Equipment and recipes.
- Quests and chronicles.
- NPCs and creatures.
- Skills, magic and effects.
- Buildings and construction components.
- World and lore information.

Editorial annotations are designed to complement authoritative game data without overwriting the underlying catalogues.

### The Sanctuary

The player area connects portal identity and account information with the game entry flow. Available account functionality depends on whether the optional application server is running and configured.

---

## World and procedural generation

The world systems combine authored world data with deterministic and on-demand generation.

### World map and regions

The world data is represented in the game data layer, including `src/data/world_manifest.json` and related index and naming modules.

The current world concept distinguishes:

- **Ardun**, the surface world.
- **Uldrun**, the world beneath the surface.
- The magical network and its resonance nodes, which connect regions and influence their state.
- Open and veiled regions with different levels of access and knowledge.

The world-zone presentation is handled separately from the runtime generation of explorable game areas.

### Provincial zones

`src/world/areas/provinceZone.js` builds explorable provincial environments using province data and biome-specific configuration.

The generator includes systems for:

- Biome-dependent terrain and atmosphere.
- Seeded placement of points of interest.
- A central resonance-node area.
- Resource and exploration locations.
- Roads, navigation data and local landmarks.
- Settlement placement and inhabitants.
- Danger-scaled encounters and regional state.

### Villages and settlements

`src/world/village.js` contains the village layout generator.

The layout logic considers:

- A central square and local street network.
- Building footprints and clearances.
- Road corridors that must remain unobstructed.
- Houses, yards and service buildings.
- Market and community locations.
- Fields, props and lighting.
- Navigation checks for generated paths.

The goal is to create settlements that remain readable and traversable, rather than scattering decorative objects without regard for their function.

### Terrain and environment

`src/world/terrain.js` provides shared terrain helpers, including seeded noise, polygon distance functions, splat painting and ground/grass/sky construction.

Biome palettes and environment systems control lighting, fog, color grading, particles and other atmospheric properties.

### Dungeons

The repository contains procedural dungeon generation and mesh-building modules under `src/engine/dungeon/`. Generation is seed-based, allowing a generated layout to be reproduced from its input seed.

---

## Quests and narrative systems

The quest architecture supports both authored quest content and generated stories.

### Quest packs

The quest-pack modules under `src/quests/packs/` separate quest data from the code that interprets it.

The system includes:

- A shared vocabulary for areas, places, objectives and supported content.
- Quest definitions and normalization.
- A condition expression language.
- Branches, choices and conditional dialogue pages.
- Reward calculation.
- Localization support.
- Compilation into the structures used by the game.
- Validation and development tooling.

Conditions can refer to quest progress, character flags, level, class, bonds, discovered story threads, regional node state, inventory currency and time-of-day states.

### Generated narrative arcs

The saga system under `src/quests/sagas/` creates story plans from templates and world state.

Its architecture includes:

- Narrative arc definitions.
- Context-sensitive arc selection.
- Seeded character and location selection.
- Encounter insertion.
- Conditional stages and choices.
- Branch and sequel handling.
- Persistent plans so an accepted story does not change when templates are edited later.
- Runtime presentation and tracking.

The intention is to make local stories feel connected to the state of the world and to the people who inhabit it.

---

## Building studio

The 3D building studio is available from the portal under **The Architect**. It can also be developed independently of the main game runtime.

Main implementation areas:

| File or directory | Responsibility |
|---|---|
| `src/workshop/buildingWorkshop.js` | Main 3D building and placement workflow |
| `src/workshop/workshopUI.js` | Studio interface |
| `src/workshop/buildingLibrary.js` | Building library integration |
| `src/workshop/blueprintSchema.js` | Blueprint structure, statistics and validation |
| `src/workshop/buildingAssembly.js` | Composition of 3D building meshes |
| `src/worldsys/buildingBlueprints.js` | Part registry, styles and material definitions |
| `src/portal/vaelithArchitectPage.js` | Portal integration and studio lifecycle |

Blueprints contain metadata and a structured building definition. The schema tracks component transforms, floors, entry information, bounds and derived statistics.

Guest/demo use and persistent saving are separate capabilities. Server-backed saving depends on the application server and the relevant account permissions.

---

## Game systems

The game code is organized by responsibility. The following is a high-level overview; the source tree is the authoritative reference for the current implementation.

| System | Main location |
|---|---|
| Game bootstrap and orchestration | `src/main.js` |
| Shared game context and events | `src/core/` |
| Runtime engine, camera and input | `src/engine/` |
| Rendering, lighting and visual effects | `src/render/` |
| World, terrain, navigation and areas | `src/world/` |
| World interactions and regional systems | `src/worldsys/` |
| Player, creatures and animals | `src/entities/` |
| Combat and status effects | `src/combat/` |
| Skills | `src/skills/` |
| Talents and progression | `src/game/` |
| Items and item APIs | `src/items/`, `src/core/catalog/` |
| Loot | `src/loot/` |
| Inventory and equipment | `src/inventory/` |
| NPCs and dialogue presentation | `src/npcs/`, `src/ui/` |
| Quests and narrative runtime | `src/quests/` |
| Bosses and encounters | `src/bosses/` |
| Rifts and companion/demo modes | `src/rift/`, `src/modes/` |
| Audio | `src/audio/` |
| Account and administration | `src/auth/`, `src/admin/` |
| Portal | `src/portal/` |
| Building studio | `src/workshop/` |

---

## Development and validation tools

The `tools/` directory contains development utilities. These scripts are not part of the browser runtime.

### Quest saga checks

From the repository root:

```bash
node tools/check_sagas.mjs
```

The script generates and validates narrative plans across the available open provinces. The number of runs per province can be supplied as an argument:

```bash
node tools/check_sagas.mjs 40
```

To print a particular arc:

```bash
node tools/check_sagas.mjs show <arc-id> [seed]
```

Use an arc ID defined in `src/quests/sagas/generator.js`.

### Talent checks

```bash
node tools/check_talents.mjs
```

### World map compilation

The repository includes a world-map compilation script:

```bash
node tools/compile_worldmap.js
```

The current script in the repository is named `tools/compile_worldmap.js`; the npm script alias is `compile:map`.

### JavaScript syntax check

The package manifest defines a basic syntax-check command:

```bash
npm run check
```

This command checks the files listed in `package.json`; it is not a full integration or gameplay test suite.

### Additional tools

Other scripts cover tasks such as:

- Character and asset utilities.
- Backup creation and engine backup workflows.
- World-name and map-data generation.
- Locale expansion.
- Thumbnail generation.
- Settlement code maintenance.
- Local development serving.
- Browser-based rendering and inspection helpers.

Read each script before running it. Some tools modify generated data or project files.

---

## Project structure

A simplified view of the current repository:

```text
.
├── admin.html                 Administration interface
├── index.html                 Vaelith portal entry point
├── play.html                  Browser game entry point
├── start.bat                  Windows local preview launcher
├── start.sh                   Linux/macOS local preview launcher
├── config.json                Application configuration
├── .env.example               Environment variable template
│
├── api/                       Static API fallback responses
├── server/
│   └── vaelith-server.mjs     Optional Node.js application server
│
├── assets/
│   ├── models/                3D models and environment kits
│   ├── textures/              Textures and visual resources
│   └── portal/                Portal artwork and imagery
│
├── vendor/
│   └── three/                 Local Three.js distribution
│
├── src/
│   ├── admin/                 Administration UI
│   ├── audio/                 Synthesized audio and music
│   ├── auth/                  Client-side account integration
│   ├── bosses/                Boss and guardian systems
│   ├── combat/                Combat runtime
│   ├── core/                  Shared context, events and catalogues
│   ├── data/                  World, character and game data
│   ├── engine/                Runtime engine and dungeon generation
│   ├── entities/               Player, creatures and animals
│   ├── game/                  Progression and game mechanics
│   ├── inventory/             Inventory and equipment
│   ├── items/                 Item definitions and APIs
│   ├── loot/                  Loot generation and drops
│   ├── modes/                 Companion and demo modes
│   ├── npcs/                  NPC runtime
│   ├── portal/                Vaelith portal and subpages
│   ├── quests/                Quest packs and narrative systems
│   ├── render/                Rendering and visual effects
│   ├── rift/                  Rift gameplay
│   ├── skills/                Skills and skill runtime
│   ├── ui/                    Game interfaces and styles
│   ├── workshop/              3D building studio
│   ├── world/                 Terrain, areas and settlements
│   └── worldsys/              World interaction and building data
│
├── documents/                 Design documents, world concepts and story notes
├── docs/                      Technical architecture and asset/audio documentation
├── scripts/                   Repository maintenance scripts
└── tools/                     Development and validation utilities
```

The tree is intentionally simplified. Consult the repository for the complete and current file list.

---

## Technical overview

### Frontend

- Native JavaScript ES modules.
- Three.js r186, loaded locally through an import map.
- WebGL rendering.
- HTML and CSS interfaces.
- No frontend bundler is required for the local development flow.

### Backend

- Node.js built-in modules in `server/vaelith-server.mjs`.
- JSON-file storage under `server/data/` in the current implementation.
- Optional Discord OAuth2 integration.
- Server-side session and permission handling.

### Deterministic generation

World and narrative generation use seeded inputs where reproducibility matters. This allows generated layouts and story plans to be reproduced and validated during development.

### Localization

The portal and game maintain localization data for German and English. Portal interface/editorial localization and game catalog text are handled in separate layers.

---

## Configuration and data

Important configuration and data locations:

| Path | Purpose |
|---|---|
| `config.json` | Local application configuration |
| `.env.example` | Documented environment variable template |
| `server/data/` | Runtime server data; created/used by the application server |
| `src/data/` | Game data, world manifest, names, catalogues and localization |
| `src/core/catalog/` | Catalog interfaces and portal-facing game data |
| `assets/` | Models, textures, sounds and portal media |
| `documents/` | World, story, quest, settlement and feature concepts |
| `docs/` | Technical documentation |

Do not edit generated world data casually. Check the associated source data and compilation scripts first, and keep deterministic generation rules consistent.

---

## Documentation

The repository contains two main documentation collections.

### Technical documentation – `docs/`

- `ARCHITECTURE.md` – runtime architecture and code contracts.
- `ASSETS.md` – asset inventory and integration notes.
- `AUDIO.md` – audio system documentation.
- `BRIEF.md`, `DESIGN.md` and other historical design notes may describe earlier project states. Verify their relevance against the current source before treating them as implementation truth.

### Design and world documentation – `documents/`

The `documents/` directory contains the evolving design reference, including:

- World concept and regional structure.
- Story and narrative foundations.
- Quest system documentation.
- Settlement and building concepts.
- Single-player and multiplayer architecture proposals.
- Item and gameplay design material.
- Development plans and implementation notes.

Some documents are proposals, explorations or historical snapshots rather than descriptions of finished code. The running source code is authoritative for what is currently implemented.

---

## Development principles

The project aims to follow these principles:

1. **World consistency:** mechanics, regions, characters and narrative should support the same coherent world.
2. **Readable procedural generation:** generated content must remain navigable, understandable and visually intentional.
3. **Determinism where it matters:** world layouts and narrative plans should be reproducible from their seeds and inputs.
4. **Separation of concerns:** game runtime, portal, editor, data catalogues and backend should have clear responsibilities.
5. **Data-driven content:** quests, catalogues, world definitions and building parts should be maintainable without rewriting their runtime systems.
6. **No fake functionality:** a visible control or documented feature should correspond to a real implementation; work in progress must be identified as such.
7. **Preserve source data:** generated output, authored source data and editorial annotations should not overwrite one another unintentionally.
8. **Security by design:** secrets stay on the server, and authorization decisions for persistent or privileged operations must be enforced server-side.

---

## License and assets

Check the repository's license and the relevant asset documentation before redistributing the project or individual assets. Third-party libraries and any externally sourced assets remain subject to their own licenses.

---

**Vaelith – The Fractured Veil**  
*A world connected by resonance. A story shaped by the choices made within it.*
