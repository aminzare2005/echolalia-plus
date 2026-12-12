"""HTML cleaning and Markdown conversion for echolalia.ir poems."""

from __future__ import annotations

import html
import re
from bs4 import BeautifulSoup
from markdownify import MarkdownConverter, SPACES

_STRIP_TAGS = ("script", "style", "iframe", "audio", "video", "img")
_MULTI_NEWLINE_RE = re.compile(r"\n{3,}")


class _PoemMarkdownConverter(MarkdownConverter):
    """MarkdownConverter configured for poetry formatting."""

    def __init__(self) -> None:
        super().__init__(
            heading_style="ATX",
            bullets="-",
            newline_style=SPACES,
            escape_asterisks=False,
            escape_underscores=False,
        )


_CONVERTER = _PoemMarkdownConverter()


def clean_title(raw_title: str) -> str:
    """Unescape HTML entities and trim whitespace from a WordPress title."""
    return html.unescape(raw_title or "").strip()


def html_to_markdown(raw_html: str) -> tuple[str, int]:
    """Clean WordPress poem HTML and convert it to Markdown.

    Returns a tuple of (markdown_text, non_empty_line_count).
    """
    if not raw_html:
        return "", 0

    soup = BeautifulSoup(raw_html, "html.parser")

    for block in soup.select("div.sing-block"):
        block.decompose()

    for tag_name in _STRIP_TAGS:
        for tag in soup.find_all(tag_name):
            tag.decompose()

    for p in soup.find_all("p"):
        # Remove empty spacer paragraphs (e.g. <p></p> or <p>&nbsp;</p>)
        if not p.get_text(strip=True).replace("\xa0", ""):
            p.decompose()

    md = _CONVERTER.convert_soup(soup)
    # Remove trailing spaces on lines that are otherwise blank
    lines = [line.rstrip() if not line.strip() else line for line in md.splitlines()]
    normalized = "\n".join(lines)
    normalized = _MULTI_NEWLINE_RE.sub("\n\n", normalized).strip()

    line_count = sum(1 for line in normalized.splitlines() if line.strip())
    return normalized, line_count
