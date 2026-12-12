"""Command-line interface for Poetshit."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from echolalia_plus.db import get_connection, get_stats, init_db
from echolalia_plus.sync import reclean_all, sync_all

DEFAULT_DB_PATH = "data/echolalia-plus.db"


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="echolalia-plus",
        description="Sync and manage Persian/translated poems from echolalia.ir",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    sync_parser = subparsers.add_parser("sync", help="Fetch poems from echolalia.ir into SQLite")
    sync_parser.add_argument("--db", default=DEFAULT_DB_PATH, help="Path to SQLite database")
    sync_parser.add_argument("--limit", type=int, default=None, help="Stop after syncing N poems")

    reclean_parser = subparsers.add_parser(
        "reclean", help="Regenerate content_markdown from content_raw_html locally"
    )
    reclean_parser.add_argument("--db", default=DEFAULT_DB_PATH, help="Path to SQLite database")

    stats_parser = subparsers.add_parser("stats", help="Show database summary statistics")
    stats_parser.add_argument("--db", default=DEFAULT_DB_PATH, help="Path to SQLite database")

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

    if args.command == "sync":
        if args.limit is not None and args.limit <= 0:
            parser.error("--limit must be a positive integer")
        summary = sync_all(args.db, limit=args.limit, progress=print)
        print(
            f"Done: {summary['poems_synced']} poems synced "
            f"(scanned {summary['scanned_posts']} posts, "
            f"{summary['poem_categories']} poem categories, {summary['tags']} tags)."
        )
        return 0

    if args.command == "reclean":
        updated = reclean_all(args.db)
        print(f"Recleaned {updated} poems in {Path(args.db)}.")
        return 0

    if args.command == "stats":
        conn = get_connection(args.db)
        try:
            init_db(conn)
            stats = get_stats(conn)
        finally:
            conn.close()

        print(f"Poems: {stats['total_poems']}")
        print(f"Poet categories (under sher): {stats['total_poets']}")
        print(f"Tags: {stats['total_tags']}")
        if stats["top_poets"]:
            print("\nTop 10 poets by poem count:")
            for idx, poet in enumerate(stats["top_poets"], start=1):
                print(f"  {idx:2d}. {poet['name']} ({poet['slug']}): {poet['poem_count']}")
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
