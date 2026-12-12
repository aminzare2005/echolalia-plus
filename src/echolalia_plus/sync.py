"""WordPress REST API fetcher and sync orchestration for echolalia.ir."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, Iterator

import httpx

from echolalia_plus.cleaner import clean_title, html_to_markdown
from echolalia_plus.db import (
    PoemRecord,
    get_connection,
    init_db,
    iter_raw_poems,
    update_cleaned_poem,
    upsert_categories,
    upsert_poem,
    upsert_tags,
)

BASE_URL = "https://echolalia.ir/wp-json/wp/v2"
DEFAULT_DELAY_SECONDS = 0.2
MAX_RETRIES = 4


class EcholaliaClient:
    """Polite HTTP client for the echolalia.ir WordPress REST API."""

    def __init__(
        self,
        base_url: str = BASE_URL,
        delay_seconds: float = DEFAULT_DELAY_SECONDS,
        timeout: float = 30.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self.delay_seconds = delay_seconds
        self._last_request_at = 0.0
        self._client = httpx.Client(
            base_url=base_url,
            timeout=timeout,
            headers={"User-Agent": "echolalia-plus/0.1.0 (+https://echolalia.ir)"},
            transport=transport,
            follow_redirects=True,
        )

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> EcholaliaClient:
        return self

    def __exit__(self, *args: object) -> None:
        self.close()

    def _throttle(self) -> None:
        if self.delay_seconds <= 0:
            return
        elapsed = time.monotonic() - self._last_request_at
        if self._last_request_at > 0 and elapsed < self.delay_seconds:
            time.sleep(self.delay_seconds - elapsed)

    def get_json(self, path: str, params: dict | None = None) -> tuple[list | dict, httpx.Headers]:
        """Perform a GET request with rate limiting and exponential-backoff retries."""
        last_error: Exception | None = None
        for attempt in range(MAX_RETRIES + 1):
            self._throttle()
            try:
                response = self._client.get(path, params=params)
                self._last_request_at = time.monotonic()
            except httpx.RequestError as exc:
                last_error = exc
                if attempt == MAX_RETRIES:
                    raise
                time.sleep(2**attempt)
                continue

            if response.status_code == 429 or response.status_code >= 500:
                last_error = httpx.HTTPStatusError(
                    f"HTTP {response.status_code}",
                    request=response.request,
                    response=response,
                )
                if attempt == MAX_RETRIES:
                    response.raise_for_status()
                retry_after = response.headers.get("Retry-After")
                wait = float(retry_after) if retry_after and retry_after.isdigit() else float(2**attempt)
                time.sleep(wait)
                continue

            response.raise_for_status()
            return response.json(), response.headers

        raise RuntimeError(f"Request failed after retries: {last_error}")

    def paginate(
        self,
        path: str,
        params: dict | None = None,
        per_page: int = 100,
    ) -> Iterator[tuple[int, int, list[dict]]]:
        """Yield (page, total_pages, items) across all pages of a WP REST endpoint."""
        base_params = dict(params or {})
        base_params["per_page"] = per_page
        base_params["page"] = 1

        data, headers = self.get_json(path, params=base_params)
        total_pages = int(headers.get("X-WP-TotalPages", "1") or "1")
        yield 1, total_pages, list(data)

        for page in range(2, total_pages + 1):
            page_params = dict(base_params)
            page_params["page"] = page
            data, _ = self.get_json(path, params=page_params)
            yield page, total_pages, list(data)


_BIOGRAPHY_TITLE_MARKERS = ("شرح زندگی", "شرح حال")


def is_biography_title(title: str) -> bool:
    """Return True if a post title indicates a poet biography rather than a poem."""
    return any(marker in title for marker in _BIOGRAPHY_TITLE_MARKERS)


def build_sher_subtree(categories: list[dict]) -> set[int]:
    """Return the category ID for 'sher' and all of its descendant category IDs."""
    sher_root_id: int | None = None
    children_by_parent: dict[int, list[int]] = defaultdict(list)

    for cat in categories:
        cat_id = int(cat["id"])
        parent_id = int(cat.get("parent", 0) or 0)
        children_by_parent[parent_id].append(cat_id)
        if str(cat.get("slug", "")).lower() == "sher":
            sher_root_id = cat_id

    if sher_root_id is None:
        raise RuntimeError("Root category with slug 'sher' was not found.")

    subtree: set[int] = set()
    queue = deque([sher_root_id])
    while queue:
        current = queue.popleft()
        if current in subtree:
            continue
        subtree.add(current)
        queue.extend(children_by_parent.get(current, []))

    return subtree


def sync_all(
    db_path: str | Path,
    *,
    limit: int | None = None,
    client: EcholaliaClient | None = None,
    progress: Callable[[str], None] | None = None,
) -> dict[str, int]:
    """Fetch categories, tags, and sher-subtree poems into SQLite."""
    log = progress or (lambda _msg: None)
    owns_client = client is None
    active_client = client or EcholaliaClient()

    conn = get_connection(db_path)
    try:
        init_db(conn)

        categories: list[dict] = []
        for page, total_pages, items in active_client.paginate("/categories"):
            categories.extend(items)
            log(f"Fetched categories page {page}/{total_pages}")

        poem_category_ids = build_sher_subtree(categories)
        known_category_ids = {int(c["id"]) for c in categories}
        cat_count = upsert_categories(conn, categories, poem_category_ids)
        log(f"Upserted {cat_count} categories ({len(poem_category_ids)} in 'sher' subtree)")

        tags: list[dict] = []
        for page, total_pages, items in active_client.paginate("/tags"):
            tags.extend(items)
            log(f"Fetched tags page {page}/{total_pages}")

        known_tag_ids = {int(t["id"]) for t in tags}
        tag_count = upsert_tags(conn, tags)
        log(f"Upserted {tag_count} tags")

        synced_poems = 0
        scanned_posts = 0
        now_iso = datetime.now(timezone.utc).isoformat()

        for page, total_pages, posts in active_client.paginate("/posts", params={"status": "publish"}):
            for post in posts:
                scanned_posts += 1
                post_cats = [int(cid) for cid in post.get("categories", [])]
                if not (set(post_cats) & poem_category_ids):
                    continue

                raw_html = str(post.get("content", {}).get("rendered", ""))
                raw_title = str(post.get("title", {}).get("rendered", ""))
                title = clean_title(raw_title)
                if is_biography_title(title):
                    continue
                md, line_count = html_to_markdown(raw_html)

                record = PoemRecord(
                    id=int(post["id"]),
                    slug=str(post.get("slug", "")),
                    title=title,
                    url=str(post.get("link", "")),
                    published_at=str(post.get("date_gmt", "")),
                    modified_at=str(post.get("modified_gmt", "")),
                    content_markdown=md,
                    content_raw_html=raw_html,
                    line_count=line_count,
                    fetched_at=now_iso,
                )

                valid_cats = [cid for cid in post_cats if cid in known_category_ids]
                valid_tags = [int(tid) for tid in post.get("tags", []) if int(tid) in known_tag_ids]
                upsert_poem(conn, record, valid_cats, valid_tags, commit=False)
                synced_poems += 1

                if limit is not None and synced_poems >= limit:
                    break

            conn.commit()
            log(f"Processed posts page {page}/{total_pages} (poems synced: {synced_poems})")
            if limit is not None and synced_poems >= limit:
                break

        return {
            "categories": cat_count,
            "poem_categories": len(poem_category_ids),
            "tags": tag_count,
            "scanned_posts": scanned_posts,
            "poems_synced": synced_poems,
        }
    finally:
        conn.close()
        if owns_client:
            active_client.close()


def reclean_all(db_path: str | Path) -> int:
    """Re-run HTML-to-Markdown cleaning on all stored poems without network access."""
    conn = get_connection(db_path)
    try:
        init_db(conn)
        updated = 0
        for poem_id, raw_html in iter_raw_poems(conn):
            md, line_count = html_to_markdown(raw_html)
            update_cleaned_poem(conn, poem_id, md, line_count, commit=False)
            updated += 1
        conn.commit()
        return updated
    finally:
        conn.close()
