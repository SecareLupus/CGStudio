# Agent Guide

## Mission
- Reboot Magic Set Editor into a modern, game-agnostic card design platform; do not copy legacy trunk code—treat it only as historical reference.
- Prioritize usability, template authoring, and extensibility; keep Magic as one plugin among many.

## Architecture & Stack (preferred)
- App shell: Tauri + TypeScript/React; Rust for native/WASM crates (rendering, packaging, CLI). Alternatives only if justified.
- Data model: JSON/YAML with JSON Schema; core types: Game, Card, Layout/Variant, Component, Keyword, Cost/Effect, Set, Printing, Asset.
- Rendering: template DSL that outputs HTML/CSS/SVG; heavy effects via Canvas/WebGL/WASM helpers. Support layer/compositing, constraint/box layout.
- Scripting: sandboxed JS (or Lua) per template/export; stable API surface, no arbitrary host access.
- CLI: headless export/render using same Rust/WASM engine; supports schema validation, template lint, image export.
- Persistence: versionable text formats; avoid custom binaries. Prepare for git-friendly diffs.

## Features to Target First
1) Schemas + plugin contract for new games/templates.  
2) Rendering engine (HTML/SVG + Canvas) with golden tests.  
3) Desktop UI: set editor, live preview, template manager, asset browser.  
4) CLI parity for export/validate.  
5) Package/registry spec with signed manifests and asset delivery.  
6) Importers: one-way migration from `.mse-set` and legacy templates into new schema.

## Working Agreements
- No direct reuse of trunk sources/assets; reimplement cleanly.
- Keep code ASCII unless files already use Unicode. Add comments sparingly where non-obvious.
- Favor small, testable modules; avoid tight coupling of UI/render/data.
- Default to `rg` for search; avoid destructive git commands.
- If sandbox blocks required ops, request approval with justification.

## Testing & CI
- Add unit tests for schema validation, parsing, and render layout logic.
- Golden image tests for templates; snapshot diffing allowed if stable.
- Lint/format: eslint/prettier for TS, rustfmt/clippy for Rust.
- Wire CI to run lint+test+build; add sample game packs for fixtures.

## Templates & Assets
- Template package contents: manifest (semver, integrity hashes), assets (fonts/images), template DSL, optional helper scripts, license.
- Rendering must be reproducible headless; disallow network fetch at render time.
- Provide a “generic TCG” starter pack and a Magic pack as examples.

## UX/Design Notes
- Cross-platform desktop; modern UI with live preview, drag-drop assets, keyboard shortcuts.
- Include search/filter, rules text helpers, booster/randomizer, and print/export flows (PDF/images).
- Consider future multi-user/version history, but keep initial design offline-first.

## Migration Helpers
- Build import tools that read legacy `.mse-set` and template files into new schemas; keep them isolated from core runtime. No legacy code reuse.

## Delivery Pattern
- Prefer incremental PRs: schema definitions → core model → renderer → UI → package/registry.
- Document decisions in `docs/` (architecture notes, schemas, package spec). Update AGENT.md if direction changes.
