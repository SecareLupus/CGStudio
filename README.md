Current Capabilities

C++03/wxWidgets desktop app with autotools + MSVC projects (src/main.cpp, src/gui/*); core modules for set/card models, keywords, packs, styles, and localization in src/data/*.
GUI features: set editor with cards/keywords/stats/random booster panels (src/gui/set), symbol editor, template/style manager, package installer/updater, printing, HTML/image export, and console panel.
Automation: interactive CLI and raw mode for scripting/export (doc/cli/cli.txt, --export, --export-images), headless image export/rendering in src/render + src/data/format/*.cpp (HTML, Apprentice/MWS, clipboard, images).
Extensibility via package system and custom templating/scripting language for games/styles/export (doc/file/index.txt, src/script/*, src/data/stylesheet.*, src/data/export_template.*).
Extras: spell checker, auto-replace, thumbnailing, update checker, installer bundling.
Pain Points / Constraints

Outdated stack (wxWidgets-era UI, custom build scripts, handwritten script engine) and Windows/Linux packaging assumptions; slow to modernize or secure.
Magic-first bias baked into templates and data types; generic card-game abstractions are thin.
Closed binary assets + ad-hoc package format and installer; no standard package manifest or signed updates.
Limited testing/CI; little separation between rendering, data model, and UI, making incremental change risky.
Rendering pipeline is CPU-bound C++/wx image code; no GPU-accelerated or browser-friendly path.
No collaboration/versioning; file format is bespoke hierarchical text with minimal tooling support.
Modern Reboot Recommendations

Core principles: game-agnostic data model (Card, Layout, Variant, Component, Keyword, Cost/Effect, Set, Printing), strict schemas (JSON/YAML + JSON Schema), and plugin-based definitions per game. Treat Magic as one plugin.
Rendering: template DSL that compiles to HTML/CSS/SVG + Canvas/WebGL for effects; use a constraint/box layout engine and layer compositing. Allow template authors to ship assets, fonts, and helper scripts (sandboxed JS or Lua).
UX: modern cross-platform desktop using a web stack.
TypeScript + React + Tauri (Rust shell) for fast startup, system dialogs/printing, and WASM hooks for rendering/layout.
Alternatively, C++/Qt or Rust/egui if you prefer native widgets; still embed a webview for live preview.
Backend/collaboration (optional): small service (Node/FastAPI) or peer-to-peer sync for multi-user editing, asset hosting, and template marketplace; integrate git-style history per set.
Automation: headless CLI that reuses the same rendering pipeline (WASM/Rust crate) for CI/export; expose a stable API and a structured scripting layer (JavaScript or Lua) instead of the legacy DSL.
Distribution: signed packages for templates/assets with manifests, semver, and integrity hashes; auto-update via HTTPS. Publish a package registry spec so the community can host mirrors.
Quality: add unit tests for schema validation/rendering, golden image tests for templates, and sample sets per game type. Wire up CI (lint, test, build) and CD for nightly builds.
Migration: write importers that read old .mse-set/templates into the new schema (one-way), but re-render with the new engine to avoid code reuse.
Suggested Roadmap (high level)

Phase 1: Define schemas and plugin contract; build core model + persistence + CLI skeleton.
Phase 2: Implement rendering engine (HTML/SVG + Canvas/WASM), live preview UI, and template authoring tools.
Phase 3: Game packs (Magic, generic TCG), export/print workflows, and package installer/registry.
Phase 4: Collaboration/versioning, marketplace UX, and advanced features (deck builders, booster/randomizer, rules text helpers).

Prototype (MVP) currently in repo

- Location: package.json + src/, schemas/, samples/
- Commands:
  - Validate sample set: npm run validate:sample
  - Render sample HTML: npm run render:sample (outputs dist/sample.html)
  - Run web editor: npm run dev:web then open http://localhost:5173/web/
- Schemas: JSON schema drafts for game, card, set in schemas/
- Sample data: samples/generic-tcg/{game.json,set.sample.json}, samples/simple-duel/{game.json,set.sample.json}, samples/mtg/{game.json,set.sample.json,atomic.sample.json}
- CLI: ccgset validate <file>, ccgset render <file> --out dist/file.html
- Web editor prototype (static, no deps): web/index.html + app.js + styles.css
  - Manage games/sets, load game/set JSON, create sets, edit cards per layout/type, live preview, validation warnings (non-blocking), download set JSON
  - MTG sample game uses MTGJSON-inspired fields (advanced fields hidden by default) and expanded card types (artifact, enchantment, land, planeswalker, battle, tribal, etc.)
  - Atomic cards registry per game: auto-apply shared data on same-name cards, freeze/unfreeze atomic cards, freeze set (locks referenced atomics)
