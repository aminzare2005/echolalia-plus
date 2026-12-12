"""Export poems from data/echolalia-plus.db into web/public/data/poems.json."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "echolalia-plus.db"
OUT_PATH = ROOT / "web" / "public" / "data" / "poems.json"


def export_poems(db_path: Path = DB_PATH, out_path: Path = OUT_PATH) -> int:
    """Export poem records with primary poet name to static JSON."""
    conn = sqlite3.connect(db_path)
    try:
        rows = conn.execute(
            """
            SELECT
                p.id,
                p.title,
                p.url,
                p.content_markdown,
                p.line_count,
                (
                    SELECT c.name
                    FROM categories c
                    JOIN poem_categories pc ON pc.category_id = c.id
                    WHERE pc.poem_id = p.id
                      AND c.is_poem_tree = 1
                      AND c.slug != 'sher'
                    ORDER BY c.id ASC
                    LIMIT 1
                ) AS poet
            FROM poems p
            WHERE p.title NOT LIKE '%شرح زندگی%'
              AND p.title NOT LIKE '%شرح حال%'
            ORDER BY p.id DESC
            """
        ).fetchall()
    finally:
        conn.close()

    records = [
        {
            "id": int(r[0]),
            "title": str(r[1]),
            "url": str(r[2]),
            "md": str(r[3]),
            "lines": int(r[4]),
            "poet": str(r[5] or ""),
        }
        for r in rows
    ]

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(
        json.dumps(records, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    return len(records)


if __name__ == "__main__":
    count = export_poems()
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"Exported {count} poems to {OUT_PATH} ({size_kb:.1f} KB)")
