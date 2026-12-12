# Echolalia Plus

A Python CLI tool that syncs all poems under the `شعر` (`sher`) category tree from `echolalia.ir` via its WordPress REST API, converts poem bodies to clean Markdown, and stores both Markdown and raw HTML backups in SQLite (`data/echolalia-plus.db`).

## Setup

```bash
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
```

## Usage

```bash
# Sync all poems (or use --limit N for testing)
.venv/bin/echolalia-plus sync
.venv/bin/echolalia-plus sync --limit 20

# Re-clean stored raw HTML locally without network requests
.venv/bin/echolalia-plus reclean

# Show database statistics and top poets
.venv/bin/echolalia-plus stats
```

## Tests

```bash
.venv/bin/pytest -v
```
