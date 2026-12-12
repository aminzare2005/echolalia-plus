# Implementation Plan: Poetshit (Phase 1 — Echolalia Poem Sync & SQLite Store)

## Goal Description
Build a clean, reproducible Python CLI tool (`poetshit`) that fetches all poems under the poetry (`شعر` / `sher`) category tree from `echolalia.ir` via its public WordPress REST API (`/wp-json/wp/v2/`), strips site-injected footer/UI HTML (such as `<div class="sing-block">`), converts the poem body to clean Markdown preserving stanzas (`<p>`) and line breaks (`<br>`), and stores both the cleaned Markdown and raw HTML backup in a local SQLite database (`data/poetshit.db`).

The database schema is designed so Phase 2 (a minimal Tinder-like web UI for daily Love/Skip reading, or an optional MCP server) can sit directly on top of `data/poetshit.db` without re-scraping `echolalia.ir`.

---

## Architecture Overview

```mermaid
flowchart LR
    API["echolalia.ir\n/wp-json/wp/v2/"] -->|1. Fetch Categories & Tags| Tree["Build Poem Category Tree\n(root: sher / id=7)"]
    API -->|2. Paginated Posts\n(filtered by poem categories)| Cleaner["HTML Cleaner\n(BeautifulSoup: drop .sing-block)"]
    Cleaner -->|3. Convert| MD["Markdown Converter\n(preserve <p> stanzas & <br> breaks)"]
    Cleaner -->|Raw HTML backup| DB[("SQLite\ndata/poetshit.db")]
    MD --> DB
    Tree --> DB
```

### Key Design Decisions (Confirmed)
1. **Content Scope:** Only posts belonging to the `شعر` (`sher`, `id=7`) category tree (and any configured extra poet root categories if needed, e.g., `swiss-poets`), excluding `story`, `philosophy`, `society`, etc.
2. **Storage Format:** Store **both** `content_markdown` (clean Markdown for direct frontend rendering) and `content_raw_html` (uncleaned `content.rendered` backup so formatting rules can be adjusted locally without re-fetching).
3. **Tech Stack:** Python 3.11+ managed with `uv`, using `httpx`, `beautifulsoup4`, `markdownify`, and built-in `sqlite3`.
4. **Phase 1 Scope:** Strictly the fetcher, HTML-to-Markdown cleaner, SQLite database, and verification tests. No MCP server or UI in Phase 1.

---

## Proposed Changes

### Project Setup & Configuration

#### [NEW] [pyproject.toml](file:///home/amin/Documents/Projects/poetshit/pyproject.toml)
Initialize the Python project using `uv` with dependencies:
- `httpx>=0.27` (async/sync HTTP client with retries and timeout handling)
- `beautifulsoup4>=4.12` (HTML parsing & `.sing-block` removal)
- `markdownify>=0.13` (HTML-to-Markdown conversion)
- `pytest>=8.0` (dev dependency for unit tests)

#### [NEW] [README.md](file:///home/amin/Documents/Projects/poetshit/README.md)
Brief usage instructions (`uv sync`, `uv run poetshit sync`, `uv run poetshit stats`, `uv run pytest`).

---

### Database Layer

#### [NEW] [src/poetshit/db.py](file:///home/amin/Documents/Projects/poetshit/src/poetshit/db.py)
SQLite schema and upsert helpers using `sqlite3` with `WAL` mode and `foreign_keys = ON`.

```sql
CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY,          -- WP category ID
    name TEXT NOT NULL,              -- e.g. 'نزار قبانی'
    slug TEXT NOT NULL,              -- e.g. 'nizar-qabbani'
    parent_id INTEGER,               -- 0 or parent category ID
    count INTEGER DEFAULT 0,
    is_poem_tree INTEGER DEFAULT 0   -- 1 if under 'sher' root
);

CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY,          -- WP tag ID
    name TEXT NOT NULL,              -- translator or theme, e.g. 'احمد پوری', 'شعر سیاسی'
    slug TEXT NOT NULL,
    count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS poems (
    id INTEGER PRIMARY KEY,          -- WP post ID
    slug TEXT NOT NULL,
    title TEXT NOT NULL,             -- HTML-unescaped title
    url TEXT NOT NULL,               -- canonical echolalia.ir link
    published_at TEXT NOT NULL,      -- ISO8601 date_gmt
    modified_at TEXT NOT NULL,       -- ISO8601 modified_gmt
    content_markdown TEXT NOT NULL,  -- cleaned Markdown for frontend rendering
    content_raw_html TEXT NOT NULL,  -- original content.rendered backup
    line_count INTEGER NOT NULL,     -- computed line count for card metadata
    fetched_at TEXT NOT NULL         -- UTC timestamp of sync
);

CREATE TABLE IF NOT EXISTS poem_categories (
    poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    PRIMARY KEY (poem_id, category_id)
);

CREATE TABLE IF NOT EXISTS poem_tags (
    poem_id INTEGER NOT NULL REFERENCES poems(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (poem_id, tag_id)
);

-- Ready for Phase 2 (Tinder-style Love / Skip UI)
CREATE TABLE IF NOT EXISTS swipes (
    poem_id INTEGER PRIMARY KEY REFERENCES poems(id) ON DELETE CASCADE,
    decision TEXT NOT NULL CHECK (decision IN ('love', 'skip')),
    swiped_at TEXT NOT NULL
);
```

---

### HTML Cleaning & Markdown Conversion

#### [NEW] [src/poetshit/cleaner.py](file:///home/amin/Documents/Projects/poetshit/src/poetshit/cleaner.py)
Transforms WordPress `content.rendered` into clean, frontend-ready Markdown:
1. Parse HTML with `BeautifulSoup(..., "html.parser")`.
2. Remove site chrome/footer blocks:
   - `div.sing-block` (contains `اکولالیا / نام شاعر / ترجمه` footer links and `<pre>`/`<h2..h6>`).
   - Empty `<p>` tags or script/style tags if any.
3. Unescape HTML entities in `title.rendered` via `html.unescape()`.
4. Convert cleaned HTML to Markdown:
   - Preserve `<br>` / `<br/>` as explicit Markdown hard line breaks (`  \n`, two trailing spaces + newline) so poetry line breaks render accurately in any standard Markdown renderer (CommonMark / `react-markdown` / `marked`).
   - Preserve `<p>` blocks as stanza breaks (`\n\n`).
   - Preserve `<em>`, `<strong>`, `<blockquote>`, `<h2>`–`<h4>` if present inside the poem body.
   - Normalize excessive blank lines (`3+` newlines -> `\n\n`) and strip leading/trailing whitespace.
5. Compute `line_count` from non-empty lines in `content_markdown`.

---

### WordPress REST API Fetcher & CLI

#### [NEW] [src/poetshit/sync.py](file:///home/amin/Documents/Projects/poetshit/src/poetshit/sync.py)
Fetches data politely and incrementally from `https://echolalia.ir/wp-json/wp/v2/`:
1. **Fetch all categories** (`/categories?per_page=100&page=N` using `X-WP-TotalPages`):
   - Traverse from root slug `sher` (`id=7`) downwards to collect all descendant category IDs (`poem_category_ids`).
   - Upsert all categories into `categories` with `is_poem_tree` flag.
2. **Fetch all tags** (`/tags?per_page=100&page=N`):
   - Upsert into `tags`.
3. **Fetch poem posts** (`/posts?categories=<comma_separated_ids>&per_page=100&page=N`):
   - Note: Since `poem_category_ids` may exceed URL length if passed all at once (~200+ poet categories), query `categories=7` if WP includes subcategories, **or** (safer, since WP REST API `categories` filter may not include children in all configs) paginate `/posts?per_page=100&page=N` and filter in Python to posts whose `categories` intersect `poem_category_ids`. (With `per_page=100`, 1,886 posts = only ~19 HTTP requests total!)
   - Add polite rate limiting (`0.2s` delay between requests) and retry with exponential backoff on transient `429`/`5xx`/network errors.
   - Support `--reclean` flag to re-run `cleaner.py` on `content_raw_html` already in SQLite without making any network requests.

#### [NEW] [src/poetshit/cli.py](file:///home/amin/Documents/Projects/poetshit/src/poetshit/cli.py)
Minimal CLI entrypoint (`poetshit` script in `pyproject.toml`):
- `poetshit sync [--db data/poetshit.db] [--limit N]` — fetch and upsert categories, tags, and poems.
- `poetshit reclean [--db data/poetshit.db]` — regenerate `content_markdown` from `content_raw_html` locally.
- `poetshit stats [--db data/poetshit.db]` — print counts (poems, poets, tags, top 10 poets by poem count).

---

### Tests

#### [NEW] [tests/test_cleaner.py](file:///home/amin/Documents/Projects/poetshit/tests/test_cleaner.py)
Unit tests using real sample HTML snippets from `echolalia.ir` (including `div.sing-block`, `<p>`, `<br>`, Persian ZWNJ characters, and HTML entities in titles) to verify:
- `.sing-block` is completely stripped.
- `<br>` becomes `  \n` and `<p>` becomes `\n\n`.
- `line_count` is accurate.

#### [NEW] [tests/test_db.py](file:///home/amin/Documents/Projects/poetshit/tests/test_db.py)
Unit tests using an in-memory/temp SQLite DB to verify idempotent upserts (running sync twice updates without duplicating rows) and foreign key integrity.

---

## Verification Plan

### Automated Tests
Run unit tests after implementation:
```bash
uv run pytest -v
```

### Live Sync & Database Verification
1. Run a small test sync first (`--limit 20` or full sync since it's only ~19 pages):
   ```bash
   uv run poetshit sync
   ```
2. Check summary statistics:
   ```bash
   uv run poetshit stats
   ```
3. Spot-check stored Markdown vs raw HTML in SQLite:
   ```bash
   sqlite3 data/poetshit.db "SELECT id, title, line_count, substr(content_markdown, 1, 200) FROM poems LIMIT 5;"
   ```
   Verify that:
   - Non-poem categories (`داستان`, `فلسفه`, `جامعه`) are excluded.
   - No `اکولالیا` / `sing-block` footer text leaks into `content_markdown`.
   - Line breaks and stanzas render cleanly as Markdown.

---

## Phase 2 (Future — Not in Scope Now)
Once `data/poetshit.db` is populated:
- Add a lightweight FastAPI server exposing `/api/daily-cards` (unread poems filtered by chosen poets) and `/api/swipe` (`love` / `skip` into `swipes`).
- Build a minimal Tinder-style swipe card web UI rendering `content_markdown` with RTL Persian typography.
- Optionally expose an MCP server over `data/poetshit.db` for querying/curating poems from AI clients.
