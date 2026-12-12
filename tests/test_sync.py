"""Unit tests for WordPress REST API sync and offline reclean."""

import json
import httpx

from echolalia_plus.db import get_connection
from echolalia_plus.sync import EcholaliaClient, build_sher_subtree, reclean_all, sync_all


def test_build_sher_subtree_excludes_other_roots():
    categories = [
        {"id": 7, "slug": "sher", "parent": 0},
        {"id": 10, "slug": "nizar", "parent": 7},
        {"id": 11, "slug": "nizar-early", "parent": 10},
        {"id": 20, "slug": "story", "parent": 0},
        {"id": 21, "slug": "short-story", "parent": 20},
    ]
    assert build_sher_subtree(categories) == {7, 10, 11}


def test_sync_all_and_reclean(tmp_path):
    categories = [
        {"id": 7, "name": "شعر", "slug": "sher", "parent": 0, "count": 2},
        {"id": 10, "name": "شاملو", "slug": "shamloo", "parent": 7, "count": 1},
        {"id": 20, "name": "داستان", "slug": "story", "parent": 0, "count": 1},
    ]
    tags = [{"id": 5, "name": "ترجمه", "slug": "translation", "count": 1}]
    posts_page_1 = [
        {
            "id": 1,
            "slug": "poem-1",
            "link": "https://echolalia.ir/poem-1/",
            "date_gmt": "2025-01-01T00:00:00",
            "modified_gmt": "2025-01-01T00:00:00",
            "title": {"rendered": "شعر &amp; یک"},
            "content": {
                "rendered": '<p>سطر یک<br>سطر دو</p><div class="sing-block">اکولالیا</div>'
            },
            "categories": [7, 10],
            "tags": [5],
        },
        {
            "id": 2,
            "slug": "story-1",
            "link": "https://echolalia.ir/story-1/",
            "date_gmt": "2025-01-01T00:00:00",
            "modified_gmt": "2025-01-01T00:00:00",
            "title": {"rendered": "داستان یک"},
            "content": {"rendered": "<p>این داستان است</p>"},
            "categories": [20],
            "tags": [],
        },
    ]

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path.endswith("/categories"):
            return httpx.Response(
                200,
                headers={"X-WP-TotalPages": "1"},
                content=json.dumps(categories),
            )
        if path.endswith("/tags"):
            return httpx.Response(
                200,
                headers={"X-WP-TotalPages": "1"},
                content=json.dumps(tags),
            )
        if path.endswith("/posts"):
            return httpx.Response(
                200,
                headers={"X-WP-TotalPages": "1"},
                content=json.dumps(posts_page_1),
            )
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    db_path = tmp_path / "sync.db"

    with EcholaliaClient(delay_seconds=0.0, transport=transport) as client:
        summary = sync_all(db_path, client=client)

    assert summary["poems_synced"] == 1
    assert summary["scanned_posts"] == 2

    conn = get_connection(db_path)
    try:
        row = conn.execute("SELECT title, content_markdown, line_count FROM poems WHERE id = 1").fetchone()
        assert row["title"] == "شعر & یک"
        assert "اکولالیا" not in row["content_markdown"]
        assert row["content_markdown"] == "سطر یک  \nسطر دو"
        assert row["line_count"] == 2
        assert conn.execute("SELECT COUNT(*) FROM poems WHERE id = 2").fetchone()[0] == 0
    finally:
        conn.close()

    assert reclean_all(db_path) == 1
