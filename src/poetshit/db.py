"""SQLite persistence layer for Poetshit."""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, Iterator

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    parent_id INTEGER,
    count INTEGER DEFAULT 0,
    is_poem_tree INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS poems (
    id INTEGER PRIMARY KEY,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    published_at TEXT NOT NULL,
    modified_at TEXT NOT NULL,
    content_markdown TEXT NOT NULL,
    content_raw_html TEXT NOT NULL,
    line_count INTEGER NOT NULL,
    fetched_at TEXT NOT NULL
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

CREATE TABLE IF NOT EXISTS swipes (
    poem_id INTEGER PRIMARY KEY REFERENCES poems(id) ON DELETE CASCADE,
    decision TEXT NOT NULL CHECK (decision IN ('love', 'skip')),
    swiped_at TEXT NOT NULL
);
"""


@dataclass(frozen=True)
class PoemRecord:
    """Normalized poem row ready for SQLite upsert."""

    id: int
    slug: str
    title: str
    url: str
    published_at: str
    modified_at: str
    content_markdown: str
    content_raw_html: str
    line_count: int
    fetched_at: str


def get_connection(db_path: str | Path) -> sqlite3.Connection:
    """Open a SQLite connection with WAL mode and foreign keys enabled."""
    path_str = str(db_path)
    if path_str != ":memory:":
        Path(path_str).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path_str)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(conn: sqlite3.Connection) -> None:
    """Create database tables if they do not exist."""
    conn.executescript(SCHEMA_SQL)
    conn.commit()


def upsert_categories(
    conn: sqlite3.Connection,
    categories: Iterable[dict],
    poem_category_ids: set[int],
) -> int:
    """Upsert WordPress categories and mark poem-tree membership."""
    rows = [
        (
            int(cat["id"]),
            str(cat["name"]),
            str(cat["slug"]),
            int(cat.get("parent", 0) or 0),
            int(cat.get("count", 0) or 0),
            1 if int(cat["id"]) in poem_category_ids else 0,
        )
        for cat in categories
    ]
    conn.executemany(
        """
        INSERT INTO categories (id, name, slug, parent_id, count, is_poem_tree)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            slug = excluded.slug,
            parent_id = excluded.parent_id,
            count = excluded.count,
            is_poem_tree = excluded.is_poem_tree
        """,
        rows,
    )
    conn.commit()
    return len(rows)


def upsert_tags(conn: sqlite3.Connection, tags: Iterable[dict]) -> int:
    """Upsert WordPress tags."""
    rows = [
        (
            int(tag["id"]),
            str(tag["name"]),
            str(tag["slug"]),
            int(tag.get("count", 0) or 0),
        )
        for tag in tags
    ]
    conn.executemany(
        """
        INSERT INTO tags (id, name, slug, count)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            slug = excluded.slug,
            count = excluded.count
        """,
        rows,
    )
    conn.commit()
    return len(rows)


def upsert_poem(
    conn: sqlite3.Connection,
    poem: PoemRecord,
    category_ids: Iterable[int],
    tag_ids: Iterable[int],
    *,
    commit: bool = True,
) -> None:
    """Upsert a poem and refresh its category and tag associations."""
    conn.execute(
        """
        INSERT INTO poems (
            id, slug, title, url, published_at, modified_at,
            content_markdown, content_raw_html, line_count, fetched_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
            slug = excluded.slug,
            title = excluded.title,
            url = excluded.url,
            published_at = excluded.published_at,
            modified_at = excluded.modified_at,
            content_markdown = excluded.content_markdown,
            content_raw_html = excluded.content_raw_html,
            line_count = excluded.line_count,
            fetched_at = excluded.fetched_at
        """,
        (
            poem.id,
            poem.slug,
            poem.title,
            poem.url,
            poem.published_at,
            poem.modified_at,
            poem.content_markdown,
            poem.content_raw_html,
            poem.line_count,
            poem.fetched_at,
        ),
    )

    conn.execute("DELETE FROM poem_categories WHERE poem_id = ?", (poem.id,))
    cat_rows = [(poem.id, int(cid)) for cid in set(category_ids)]
    if cat_rows:
        conn.executemany(
            "INSERT OR IGNORE INTO poem_categories (poem_id, category_id) VALUES (?, ?)",
            cat_rows,
        )

    conn.execute("DELETE FROM poem_tags WHERE poem_id = ?", (poem.id,))
    tag_rows = [(poem.id, int(tid)) for tid in set(tag_ids)]
    if tag_rows:
        conn.executemany(
            "INSERT OR IGNORE INTO poem_tags (poem_id, tag_id) VALUES (?, ?)",
            tag_rows,
        )

    if commit:
        conn.commit()


def iter_raw_poems(conn: sqlite3.Connection) -> Iterator[tuple[int, str]]:
    """Yield (poem_id, content_raw_html) for all stored poems."""
    cursor = conn.execute("SELECT id, content_raw_html FROM poems ORDER BY id")
    for row in cursor:
        yield int(row["id"]), str(row["content_raw_html"])


def update_cleaned_poem(
    conn: sqlite3.Connection,
    poem_id: int,
    content_markdown: str,
    line_count: int,
    *,
    commit: bool = False,
) -> None:
    """Update cleaned Markdown and line count for an existing poem."""
    conn.execute(
        """
        UPDATE poems
        SET content_markdown = ?, line_count = ?
        WHERE id = ?
        """,
        (content_markdown, line_count, poem_id),
    )
    if commit:
        conn.commit()


def get_stats(conn: sqlite3.Connection) -> dict:
    """Return summary counts and top 10 poem-tree categories (poets)."""
    total_poems = conn.execute("SELECT COUNT(*) FROM poems").fetchone()[0]
    total_poem_categories = conn.execute(
        "SELECT COUNT(*) FROM categories WHERE is_poem_tree = 1 AND slug != 'sher'"
    ).fetchone()[0]
    total_tags = conn.execute("SELECT COUNT(*) FROM tags").fetchone()[0]

    top_poets = [
        {"id": row["id"], "name": row["name"], "slug": row["slug"], "poem_count": row["poem_count"]}
        for row in conn.execute(
            """
            SELECT c.id, c.name, c.slug, COUNT(pc.poem_id) AS poem_count
            FROM categories c
            JOIN poem_categories pc ON pc.category_id = c.id
            WHERE c.is_poem_tree = 1 AND c.slug != 'sher'
            GROUP BY c.id
            ORDER BY poem_count DESC, c.name ASC
            LIMIT 10
            """
        )
    ]

    return {
        "total_poems": total_poems,
        "total_poets": total_poem_categories,
        "total_tags": total_tags,
        "top_poets": top_poets,
    }
