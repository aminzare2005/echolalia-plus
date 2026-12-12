# Echolalia Plus (`اکولالیا پلاس`)

A clean Persian poetry reader and archival toolkit built on top of the poetry (`شعر` / `sher`) archive from [echolalia.ir](https://echolalia.ir):

1. **Python CLI (`src/echolalia_plus/`)** — Fetches poems via the WordPress REST API, filters out non-poem categories and poet biographies, strips site chrome (`div.sing-block`, media/scripts), converts poem bodies to clean Markdown, and stores both Markdown and raw HTML backups in SQLite (`data/echolalia-plus.db`).
2. **Web App (`web/`)** — A minimal, editorial-paper Persian RTL Next.js app for reading poems one by one with **پسندیدم (Love)** and **بعدی (Next)** actions, a **پسندیده‌ها (Loved)** archive, light/dark themes, the [Tanha](https://rastikerdar.github.io/tanha-font/) font, and JSON backup Export/Import — ready for zero-config deployment on Vercel.

---

## 1. Python CLI & Data Sync

### Setup

```bash
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
```

### Usage

```bash
# Sync all poems under the 'sher' category tree (use --limit N for testing)
.venv/bin/echolalia-plus sync
.venv/bin/echolalia-plus sync --limit 20

# Re-clean stored raw HTML locally without network requests
.venv/bin/echolalia-plus reclean

# Show database summary and top poets
.venv/bin/echolalia-plus stats

# Export poems from SQLite to the web app's static dataset (web/public/data/poems.json)
.venv/bin/python3 scripts/export_web_data.py
```

### Python Tests

```bash
.venv/bin/pytest -v
```

---

## 2. Web App (`web/`)

### Local Development

```bash
cd web
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

### Checks & Production Build

```bash
cd web
pnpm test
pnpm lint
pnpm build
```

### Deploy on Vercel

1. Import the repository in Vercel.
2. Set **Root Directory** to `web`.
3. Deploy — no environment variables or external database required (`web/public/data/poems.json` is served statically, and user state is stored in `localStorage` with JSON Export/Import backup).
