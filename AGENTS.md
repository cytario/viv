# AGENTS.md — @cytario/viv

cytario's maintained fork of [Viv](https://github.com/hms-dbmi/viv): a
WebGL-powered toolkit for interactive visualization of high-resolution,
multiplexed bioimaging datasets. Published to npm as `@cytario/viv`, MIT.

## History

- **Fork point:** upstream `hms-dbmi/viv` at `f7baf85` ("Version Packages
  (#983)", upstream `0.14.2`, 2026-09-23).
- **One package, not a workspace.** The fork collapsed upstream's eight
  `@vivjs/*` workspaces (`packages/{constants,extensions,layers,loaders,main,types,viewers,views}`)
  into a single published package (`0bdf9a1`). The `@vivjs/*` scope stays with
  upstream; every public symbol is re-exported from `src/index.ts`.
- **The Avivator demo is gone.** `sites/avivator/` and its CI/deploy were
  removed (`1946a94`) — this repository is a library, cytario serves as its
  demo.
- **Tooling moved to the cytario standard** (`1f193a3`): npm (upstream used
  pnpm), semantic-release (upstream used changesets), Node 26 CI, npm
  trusted publishing. The render suite (`tests/render/`) was added to gate
  rendering-stack upgrades.
- **Attribution is part of the contract.** `LICENSE` keeps the upstream
  copyright line next to the cytario one, `CITATION.cff` keeps the paper and
  its authors, `THIRD_PARTY_NOTICES.md` covers bundled third-party code
  (`glsl-colormap` shaders, adapted MIT code). Never remove or rewrite them.

---

## Tech Stack

| Layer       | Technology                                                                     |
| ----------- | ------------------------------------------------------------------------------ |
| Language    | TypeScript 5.9 (strict) + JavaScript (`.js`/`.jsx` with JSDoc types)           |
| Rendering   | deck.gl ~9.4, luma.gl ~9.4, math.gl 4.1                                        |
| Formats     | OME-TIFF (`geotiff`), OME-NGFF v0.4/v0.5 (`zarrita`), LZW (`lzw-tiff-decoder`) |
| Validation  | zod 4 (OME-XML schema in `src/loaders/omexml.ts`)                              |
| Build       | unbuild 3 (rollup), `.d.ts` bundling, ESM-only                                 |
| Docs        | documentation.js + rollup over `sites/docs/`                                   |
| Lint/format | Biome 1.9 (`biome ci .`)                                                       |
| Tests       | Vitest 4 — `unit` (jsdom) and `render` (headless Chromium, WebGL2)             |
| Release     | semantic-release 26, npm trusted publishing (OIDC), GitHub releases            |
| CI/CD       | GitHub Actions, Node 26, composite action `.github/actions/test-and-build`     |

---

## Project Layout

```
src/
├── index.ts                     public entry — re-exports the whole surface
├── constants/index.ts           MAX_CHANNELS, DTYPE_VALUES, COLORMAPS, shader placeholders
├── types/index.d.ts             Viv<LayerProps, S> prop typing for layers/viewers
├── extensions/                  deck.gl shader extensions
│   ├── viv-shader-assembler.ts  VivShaderAssembler, VivLayerExtension, expandShaderModule
│   ├── color-palette-extension/ channels, colours, opacity
│   ├── lens-extension/          focus lens
│   ├── additive-colormap-extension/       colormaps on 2D layers
│   ├── additive-colormap-3d-extensions/   3D colormaps (MIP / additive)
│   ├── color-palette-3d-extensions/       3D palettes (MIP / additive)
│   └── generated-colormaps.js   GENERATED — gitignored, do not edit
├── layers/
│   ├── image-layer.js           single-resolution; picks BitmapLayer or XRLayer
│   ├── multiscale-image-layer/  TileLayer + background ImageLayer
│   ├── xr-layer/                per-channel shader layer (dtype-aware)
│   ├── bitmap-layer.js          interleaved RGB / photometric interpretation
│   ├── xr-3d-layer/             volumetric ray-casting
│   ├── volume-layer/            plane stack → XR3DLayer
│   ├── overview-layer.js, scale-bar-layer.js
├── loaders/
│   ├── omexml.ts                zod schema for OME-XML
│   ├── tiff/                    OME-TIFF, multi-TIFF, indexed (offsets), pixel source
│   ├── zarr/                    OME-NGFF, bioformats-zarr, pixel source
│   └── utils.ts                 getChannelStats, getImageSize, isInterleaved
├── views/                       deck.gl views: DetailView, OverviewView, ScaleBarView, SideBySideView, VolumeView
├── viewers/                     React components: VivViewer, PictureInPictureViewer, SideBySideViewer, VolumeViewer
tests/
├── extensions/ layers/ loaders/ views/    unit project (jsdom)
├── release/                               release tooling tests
│   ├── release-config.spec.ts             renders notes from .releaserc.json
│   └── release-commits.spec.ts            dependency commit types
├── render/                                render project (headless Chromium)
│   ├── harness/                           scene, viewer, pixels, sources, pending
│   ├── layers.spec.ts viewers.spec.ts fixtures.spec.ts harness.spec.ts
└── loaders/fixtures/                      checked-in OME-TIFF / OME-Zarr fixtures
sites/docs/                      API documentation site (documentation.js)
scripts/
├── prepare-colormaps.mjs        glsl-colormap → src/extensions/generated-colormaps.js
├── directory-to-memory-store.mjs  zarr directory → base64 JSON store for tests
└── check-release-commits.mjs    CI guard: dependency commits must cut a release
```

---

## Commands

```bash
npm ci                      # install (package manager MUST be npm)
npm run build               # unbuild → dist/ (ESM + rolled .d.ts)
npm test                    # unit + render projects
npm run test:unit           # tests/** except tests/render
npm run test:render         # tests/render/** in headless Chromium
npm run lint                # biome ci .
npm run fix                 # biome check --write .   (format + organize imports)
npm run typecheck           # tsc --noEmit
npm run docs:build          # documentation.js site
npm run release             # semantic-release (CI only on main)
```

One test file / by name:

```bash
npx vitest run --project unit tests/layers/image-layer.spec.js
npx vitest run --project render -t "colormap"
```

The render suite needs Chromium once: `npx playwright install chromium`.
The colormap module is generated before every `test`, `build` and `docs:bundle`
(`pretest`, `prebuild`, `predocs:bundle`); it is gitignored, never commit it.

---

## Code Conventions

### Formatting

Biome is the source of truth for whitespace and import order
(`biome ci .` is a CI gate). Config: 2-space indent, single quotes, no trailing
commas, `arrowParentheses: "asNeeded"`, organized imports.

**Hard rule for agents:** after any edit, run `npm run fix` before reporting
done, then `npm run lint`. Do not hand-match formatting. `package.json` is
excluded from Biome file formatting (but keep valid JSON).

### Imports

- External packages first, then relative (`../constants/index`, `./bitmap-layer`)
  — Biome sorts them, do not fight it.
- Relative imports are extensionless (`from './utils'`) except the generated
  colormap module (`.js`).
- Use `import type` for type-only imports (`verbatimModuleSyntax` is on).

### Exports and public API

- `src/index.ts` is the only public entry — re-export there, never import from
  `src/*` paths in docs examples or consumer code.
- Named exports only, no default exports on the public surface.
- Adding/removing/moving a public symbol is a breaking change — mark it in the
  commit (see **Commit messages** below).
- JSDoc drives the API docs (`documentation.js`) — keep the existing JSDoc on
  layers, viewers and loaders accurate when signatures change.

### TypeScript

- `strict` is on; no `any` without a comment saying why.
- `src/types/index.d.ts` holds `Viv<LayerProps, S>` — the typed layer props.
- Layers/views are predominantly `.js` with JSDoc types; new TypeScript files
  should be `.ts`.
- Code must build as **ESM only** (`build.config.ts` emits no CJS).

### Naming

- Classes live in their own file named after them: `DetailView.js`,
  `PictureInPictureViewer.jsx`, `color-palette-extension.js`.
- Layer helpers are kebab-case dirs with the entry file named like the dir
  (`xr-layer/xr-layer.js`, `volume-layer/volume-layer.js`).
- Shader modules are `*-module.js`; glsl sources are `*-vertex.glsl.js` /
  `*-fragment.glsl.ts`.
- Public layer props are camelCase and unchanged from upstream (`contrastLimits`,
  `channelsVisible`, `selections`, `viewportId`).

### Comments

- Default to **no comments**. Well-named identifiers carry the meaning. Only
  add one when the _why_ is non-obvious (a GPU/luma workaround, a subtle
  invariant, shader text-processing that would surprise a reader).
- One short line in most cases. Never restate what the code says, never write
  multi-paragraph commentary.
- Do **not** reference ticket IDs (`C-123`) or requirement IDs (`SRS-CY-…`) in
  code comments, JSDoc or test names — they rot.
- Do not narrate history ("originally", "before the fix", "used to"). That is
  `git blame`'s job.
- Upstream issue links are allowed in shader/rendering workarounds where the
  reference is the reason (e.g. `See #975`).

### Root-Cause Fixes Over Workarounds

- Fix at the source. If a dependency ships a packaging bug, fix it in the
  dependency (or with a documented local shim naming the upstream bug) rather
  than piling on aliases and shims.
- When a shim is unavoidable, keep it to the smallest declaration and say why
  in one line (e.g. `src/loaders/…` declarations for a package whose `exports`
  omits `types`).
- Identify the root cause before writing code; avoid cascading "fix the fix"
  patches.

---

## Testing

Two Vitest projects (`vitest.config.js`):

| Project  | Environment                                  | Scope                               |
| -------- | -------------------------------------------- | ----------------------------------- |
| `unit`   | jsdom + `vitest-canvas-mock`                 | `tests/**` except `tests/render/**` |
| `render` | headless Chromium, real WebGL2 (SwiftShader) | `tests/render/**`                   |

- Prefer `test()` — a couple of upstream `it()` calls remain in `tests/layers/image-layer.spec.js`. `describe`/`test`/`expect` are globals.
- A change that affects rendering, loading or the public API needs coverage.
- **Never weaken, skip or delete a test to get green.** Fix the cause.
- Unit fixtures live in `tests/loaders/fixtures/` (a 3-channel OME-TIFF, a
  tiled LZW-compressed pyramid whose resolutions are SubIFDs, an OME-Zarr v0.4
  and v0.5 store, a multi-TIFF set, a bioformats-zarr store).
  Regenerate the JSON stores with `scripts/directory-to-memory-store.mjs`.

### Render suite

The render suite is the **compatibility gate for the rendering stack** (deck.gl,
luma.gl, the shader toolchain). It asserts what a frame _does_ — a layer drew,
an error surfaced — never pixel-identical output, so a dependency bump does not
turn into a re-baselining exercise.

Harness (`tests/render/harness/`):

- `renderScene({ layers, target, zoom, orbit })` → `Scene` (`deck`, `canvas`, `frame`, `faults`).
  Draws raw layers on a real device, collects deck.gl `onError`, luma.gl device
  `onError` and the page's `error`/`unhandledrejection` queues, then waits until
  fetches in flight have drained and the frame has been quiet.
- `mountViewer(Component, props)` → same for the React viewers (which own their
  Deck instance; also captures console errors and `deckProps.onError`).
- `readFrame(canvas).stats(region)` → `{ coverage, mean }` (cheap picture stats).
- `rasterSource` / `pyramidSource` / `volumeSource` → synthetic `PixelSource`s
  for any dtype; they are wrapped by `trackWork` so in-flight fetches hold the
  quiet window open.
- `expectNoFaults(scene)` / `expectNoViewerFaults(viewer)` — the standard tail
  of every render test.
- `harness.spec.ts` is the negative self-test (a broken shader and a rejecting
  raster must fail the scene) — keep it green.

### Release config test

`tests/release/release-config.spec.ts` reads `.releaserc.json` and calls the
configured release-notes generator directly. `semantic-release --dry-run`
short-circuits on any branch other than `main`, so only this test can catch a
preset/writer incompatibility before merge.

`tests/release/release-commits.spec.ts` exercises
`scripts/check-release-commits.mjs` in throwaway git repos: `fix(deps)` and
`feat(deps)` pass, a runtime dependency bump under a hidden type fails, and a
dev-only `chore(deps)` passes.

---

## Architecture

- **Layer → View → Viewer.** A `View` (e.g. `DetailView`) maps a view state to
  layers via `getLayers`; `VivViewer` renders `DeckGL` with those views;
  `PictureInPictureViewer`/`SideBySideViewer`/`VolumeViewer` compose views and
  layer props for the common layouts. Viewers never reimplement layer logic.
- **Dynamic channel count.** Viv's shaders are templates with
  `VIV_CHANNEL_INDEX_PLACEHOLDER` / `VIV_PLANE_INDEX_PLACEHOLDER`. The
  `VivShaderAssembler` and `expandShaderModule()` expand a module per layer
  instance (`getNumChannels()` / `getNumPlanes()`); `MAX_CHANNELS = 10` bounds
  the UBO layout. Do not hard-code channel counts in shaders; add a placeholder
  and let the assembler expand it.
- **Loaders return `PixelSource`.** Each level exposes `getRaster`/`getTile`,
  `shape`, `labels`, `dtype`, `tileSize` and `meta` (photometric
  interpretation, physical sizes). `isInterleaved(shape)` (last dim 3 or 4)
  routes to the `BitmapLayer` path; everything else goes through `XRLayer`.
- **TIFF tags are deferred (geotiff 3).** `fileDirectory` is a tag map read
  through `getValue(tag)` (throws when deferred) or `await loadValue(tag)`;
  `SubIFDs`, `ImageDescription`, `TileOffsets` and `StripOffsets` are deferred.
  Pyramid levels are read with `tiff.parser.parseFileDirectoryAt(offset)`.
- **Tile path.** `MultiscaleImageLayer` is a `TileLayer` (zoom-inverted index)
  plus a background `ImageLayer` of the lowest resolution — so a failing tile
  fetch does not blank the canvas; tile failures surface via `onTileError`.
- **Volume path.** `VolumeLayer` stacks planes into one contiguous buffer and
  ray-casts with `XR3DLayer`; 3D extensions pick additive blend or MIP.
- **Picking.** Every render path picks: deck.gl's picking pass returns the
  layer under the cursor. Picking colours come from deck's built-in shader
  instance id (`picking_getPickingColorFromInstanceID()`), not from an
  attribute — deck.gl 9.4 no longer generates `instancePickingColors`.

---

## Git & CI/CD

### Commit messages and releases

**Conventional Commits, and the commit type is the release trigger.**
semantic-release runs on push to `main` (`.releaserc.json`,
`.github/workflows/release.yml`) and analyses the individual commits — this
repository merges with merge commits, not squashes, so every commit in a PR
counts. Version → bump:

| Commit                                                                    | Release              |
| ------------------------------------------------------------------------- | -------------------- |
| `feat: …`                                                                 | **minor**            |
| `fix: …`, `perf: …`                                                       | **patch**            |
| `revert: …` carrying the `This reverts commit <sha>.` footer              | **patch**            |
| any type with `!` (`feat!:`, `fix(api)!:`) or a `BREAKING CHANGE:` footer | **major**            |
| `docs:`, `style:`, `chore:`, `refactor:`, `test:`, `build:`, `ci:`        | **nothing — hidden** |

Hidden types appear in **no** changelog and cut **no** release. Consequences:

- **Anything a consumer can observe must be `feat:` or `fix:`** (or breaking).
  Do not hide a shipped change behind `chore:`/`refactor:`/`docs:` just because
  the diff is small or mostly mechanical.
- **Runtime dependency updates are `fix(deps): …` or `feat(deps): …` — never
  `chore(deps)`.** The shared `local>cytario/renovate-config` sets
  `semanticCommitType: fix`, `semanticCommitScope: deps` for exactly this: a
  merged dependency update must cut a release and land in the changelog.
  This package bundles its dependencies' behaviour (`zod` 4, `zarrita` 0.7,
  `quickselect` 3 all shipped in 1.0.2), and `dist/index.d.ts` re-exports
  `zarrita` types, so a bump can change the public surface: say so in the body
  and mark it breaking when it does. Dev-dependency-only commits may stay
  `chore(deps)`.
- `scripts/check-release-commits.mjs` gates this in CI: a commit that changes
  `dependencies` or `peerDependencies` in `package.json` must not use a hidden
  type.
- Squash/merge commits are ignored by the analyser; the individual commits are
  what ship.
- `package.json` `version` is `0.0.0-development` — **do not edit it**;
  semantic-release sets the published version. Do not edit release notes by
  hand either.

### Pre-commit hooks

Husky 9 (`.husky/`), installed by `npm install` (`prepare: husky || true`):

- `commit-msg` — commitlint (`@commitlint/config-conventional`).
- `pre-commit` — `npm run lint` and `npm run typecheck`.

Never commit with hooks disabled (`--no-verify`, `core.hooksPath=/dev/null`).

### CI pipeline (GitHub Actions)

1. `ci.yml` on PRs → `.github/actions/test-and-build`: Node 26, `npm ci`,
   Playwright Chromium (cached), `lint`, `typecheck`, `test` (unit + render),
   `build`; plus the commit-message check.
2. `release.yml` on push to `main` → the same action, then
   `npx semantic-release`: publishes `@cytario/viv` and creates the GitHub
   release. Authentication is **npm trusted publishing (OIDC)** via
   `id-token: write` — no `NPM_TOKEN` secret exists. The trusted publisher on
   the npm package settings must stay `repository cytario/viv`,
   `workflow release.yml`, and must allow **direct** `npm publish`
   (semantic-release does not use `npm publish --stage`).
3. `enforce-semi-linear.yml` on PRs → `cytario/enforce-semi-linear-history@v1`.

Green means the whole gate; a failing check blocks merge whoever caused it.

### Branching

- `main` is the default and release branch. PRs target `main` and require
  passing CI; the user merges — agents never merge and never push to `main`.
- **Semi-linear history:** rebase feature branches onto `origin/main`; never
  merge `main` into a branch, never force-push a branch someone else reviews.
- One request = one PR. Cross-repo work that must ship together gets matched
  branch names.
- PR titles: if a Plane ticket is in play, start with the ticket ID —
  `[C-123]` brackets only on the PR that _closes_ the ticket, bare/parenthesized
  for references. If there is no ticket, use the Conventional-Commit summary.

### Worktrees

Create git worktrees as **sibling directories** of the main checkout — never a
directory inside a repository (it pollutes builds, globs and file watchers):

```bash
git -C ~/src/viv worktree add ../viv-<suffix> -b <branch> origin/main
```

### Node

CI runs **Node 26** (LTS) — semantic-release 26 and the release plugins require
`>=26.13`. Local development on Node 24 still runs the test suite; npm only
warns `EBADENGINE` for the release-only packages. Do not add an `engines` field
to `package.json` — the package is published and consumers do not need Node 26.

---

## Upgrading the rendering stack

deck.gl and luma.gl are peer dependencies (`~9.4.0`) provided by the host app,
and their devDependency copies are what the tests run against — bump both
together in the same commit, then let the render suite decide. Blockers seen on
the last pass (kept here so the next upgrade does not rediscover them):

- **luma.gl 10 requires deck.gl 10**, which was beta-only; the stack moves as
  one unit.
- **`@math.gl/core` 5** duplicates the library: deck.gl 9.4 pins `^4.1.0`.
- **vitest 5** is refused by `@deck.gl/test-utils` 9.4 (`vitest@^4.0.18`
  peer); it moves with deck.gl 10.
- **typescript 7** ships no compiler API (`.d.ts` bundling fails) and `unbuild`
  3 peers on `^5.9.2`.
- **Biome 2** reformats Markdown and reorders imports across the tree and adds
  rules needing manual fixes — a separate PR.
- **semantic-release 26 / plugins 14+ / preset 10** require Node `>=26.13` and
  the v10 `conventionalcommits` preset requires writer 9+ (which only ships
  with `release-notes-generator` 15). Take the family together.

---

## Key Domain Concepts

- **Channel** — one imaging modality/fluorophore; rendered with its own colour
  (`colors`), visibility (`channelsVisible`) and contrast ramp
  (`contrastLimits`).
- **Selection** — the `{ t, c, z }` slice(s) requested from a `PixelSource`;
  the number of selections is the layer's channel count.
- **Pyramid / multiscale** — a `PixelSource[]` ordered highest resolution
  first; `MultiscaleImageLayer` fetches tiles per resolution.
- **Tile size** — `getTile` returns tiles of at most `tileSize`; edge tiles are
  partial.
- **Interleaved data** — last shape dimension 3 or 4 (RGB/RGBA); goes through
  `BitmapLayer` with photometric-interpretation shaders, not `XRLayer`.
- **dtype** — `DTYPE_VALUES` maps `Uint8`/`Uint16`/`Uint32`/`Float32`/`Int8`/
  `Int16`/`Int32`/`Float64` to sampler/format/max; `Float64` is cast to
  `Float32` for rendering.
- **Extension** — a deck.gl `LayerExtension` that contributes shader modules or
  props (`ColorPaletteExtension`, `LensExtension`, `AdditiveColormapExtension`,
  3D variants).
- **Colormap** — named GLSL function from `glsl-colormap`; generated into
  `src/extensions/generated-colormaps.js` and exposed as `COLORMAPS`.
- **View / Viewer** — a `VivView` describes one viewport and its layers; a
  Viewer is the React component that owns the `DeckGL` instance.
