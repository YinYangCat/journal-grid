# Contributing to JournalGrid

Thank you for contributing! JournalGrid is built around the **Universal Tabular Engine** (see [ADR 0001](docs/adr/0001-universal-tabular-engine.md)): every page and component compiles to `Cell` / `Table` / `TextItem` / `ShapeItem`, rendered identically by CLI `typst` and browser `typst.ts` WASM.

---

## 1. Local Development Setup

### Option A: Nix Flake + direnv (Recommended)
```bash
direnv allow
npm install
npm run web:dev
```

### Option B: Manual Toolchain
- **Node.js 22+**
- **Typst CLI** (`typst`)
- **poppler-utils** (`pdfinfo`, `pdftotext` — used by PDF integration tests)

```bash
npm install
npm test          # TypeScript build + unit & Typst PDF tests
npm run web:dev   # Local workbench at http://localhost:5173
npm run web:build # Verify production static bundle (dist-web/)
```

### Testing

Run `npx playwright install --only-shell chromium` once after installing dependencies and again after Playwright upgrades. On Linux, add `--with-deps` if browser libraries are missing.

| Command | Coverage |
| --- | --- |
| `npm run test:unit` | Pure configuration, date and calendar logic |
| `npm run test:integration` | Planner, Typst and PDF checks |
| `npm test` | Both Node suites with one TypeScript build |
| `npm run test:e2e` | Build the static site and run Chromium against Vite preview on 127.0.0.1:4173 |
| `npm run test:all` | All three levels, as in CI |

Use `tests/*.unit.test.ts` and `tests/*.integration.test.ts` for Node tests and `e2e/*.spec.ts` for browser flows. Browser tests block the external holiday feed. Leave port 4173 free so Playwright can start and stop its own server.

### Personal Local Presets
Drop any personal YAML blueprint at `presets/personal.local.yaml` (or `presets/*.local.yaml`). It is gitignored, auto-loaded in `npm run web:dev`, and stripped from production `dist-web/` builds.

---

## 2. Branching & Commit Workflow

Direct pushes to `main` are protected. Always work on a short-lived feature branch:

| Prefix | Use for | Example |
|---|---|---|
| `feat/` | New features or YAML capabilities | `feat/a3-two-up-signatures` |
| `fix/` | Bug fixes | `fix/ics-timezone-offset` |
| `refactor/` | Internal refactors without breaking behavior | `refactor/impose-margins` |
| `docs/` | Documentation, ADRs, guides | `docs/update-ai-guide` |
| `chore/` | Tooling, CI, dependencies | `chore/bump-vite` |

### Workflow
```bash
git checkout main && git pull origin main
git checkout -b feat/your-change
# Make small, atomic, single-purpose commits (Conventional Commits: feat:, fix:, refactor:, docs:, test:, chore:)
npm run test:all
git push -u origin feat/your-change
# Open a Pull Request targeting `main`
```

---

## 3. Main Branch Protection & GitHub Pages Setup (Maintainers)

1. **Enable GitHub Pages:**
   - Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
   - Every push to `main` runs **Test & Build** (`npm test` + `npm run test:e2e`) and automatically deploys `dist-web/` on green CI.
2. **Import the `main` Branch Ruleset:**
   - Go to **Settings → Rules → Rulesets → New ruleset → Import a ruleset** and upload [`.github/rulesets/main-protection.json`](.github/rulesets/main-protection.json).
   - This enforces:
     - Pull Request required before merging into `main`
     - Required status check: **`Test & Build`** must pass
     - No force-pushes and no deletion of `main`
3. **Sync Issue Labels:**
   - Standard labels are defined in [`.github/labels.yml`](.github/labels.yml) (can be created manually or synced via `gh label create`).

---

## 4. Architecture & Design Guardrails

- **Universal Tabular Principle:** Prefer extending `Cell` / `Table` / `TextItem` / `ShapeItem` over adding specialized black-box layout blocks.
- **Keep printing out of YAML:** Visual layout lives in YAML; physical sheet imposition (A4/A3/Letter, sewn signatures, loose-leaf) lives in `src/impose.ts` and the Export UI / CLI flags.
- **No third-party trademarks:** Use generic paper size names (`slim-tall`, `b6-slim`, `a5`, `custom`).
- **Keep browser & CLI in parity:** Any change to `templates/table.typ` or `src/` must pass `npm run test:all` (CLI Typst and the browser WASM bundle).
