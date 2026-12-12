"""Unit tests for SQLite schema, idempotent upserts, and stats."""

from echolalia_plus.db import (
    PoemRecord,
    get_connection,
    get_stats,
    init_db,
    upsert_categories,
    upsert_poem,
    upsert_tags,
)


def test_idempotent_upserts_and_stats(tmp_path):
    db_path = tmp_path / "test.db"
    conn = get_connection(db_path)
    try:
        init_db(conn)

        categories = [
            {"id": 7, "name": "شعر", "slug": "sher", "parent": 0, "count": 2},
            {"id": 12, "name": "نزار قبانی", "slug": "nizar-qabbani", "parent": 7, "count": 1},
            {"id": 99, "name": "داستان", "slug": "story", "parent": 0, "count": 5},
        ]
        upsert_categories(conn, categories, poem_category_ids={7, 12})

        tags = [
            {"id": 101, "name": "احمد پوری", "slug": "ahmad-pouri", "count": 1},
            {"id": 102, "name": "عاشقانه", "slug": "romantic", "count": 1},
        ]
        upsert_tags(conn, tags)

        poem_v1 = PoemRecord(
            id=500,
            slug="poem-500",
            title="عنوان اول",
            url="https://echolalia.ir/poem-500/",
            published_at="2025-01-01T00:00:00",
            modified_at="2025-01-01T00:00:00",
            content_markdown="خط اول",
            content_raw_html="<p>خط اول</p>",
            line_count=1,
            fetched_at="2026-01-01T00:00:00+00:00",
        )
        upsert_poem(conn, poem_v1, category_ids=[7, 12], tag_ids=[101, 102])

        # Re-upsert same poem with updated content and fewer tags
        poem_v2 = PoemRecord(
            id=500,
            slug="poem-500",
            title="عنوان ویرایش‌شده",
            url="https://echolalia.ir/poem-500/",
            published_at="2025-01-01T00:00:00",
            modified_at="2025-01-02T00:00:00",
            content_markdown="خط اول  \nخط دوم",
            content_raw_html="<p>خط اول<br>خط دوم</p>",
            line_count=2,
            fetched_at="2026-01-02T00:00:00+00:00",
        )
        upsert_poem(conn, poem_v2, category_ids=[7, 12], tag_ids=[101])

        assert conn.execute("SELECT COUNT(*) FROM poems").fetchone()[0] == 1
        row = conn.execute("SELECT title, line_count FROM poems WHERE id = 500").fetchone()
        assert row["title"] == "عنوان ویرایش‌شده"
        assert row["line_count"] == 2
        assert conn.execute("SELECT COUNT(*) FROM poem_tags WHERE poem_id = 500").fetchone()[0] == 1

        stats = get_stats(conn)
        assert stats["total_poems"] == 1
        assert stats["total_poets"] == 1  # excludes 'sher' root and 'story'
        assert stats["total_tags"] == 2
        assert stats["top_poets"][0]["name"] == "نزار قبانی"
        assert stats["top_poets"][0]["poem_count"] == 1
    finally:
        conn.close()
