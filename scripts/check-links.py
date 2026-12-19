#!/usr/bin/env python3
"""Check local links and asset references in the static site without network access."""
from __future__ import annotations

import posixpath
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class ReferenceParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.references: list[tuple[Path, str, int]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for name, value in attrs:
            if name.lower() in {"href", "src"} and value:
                self.references.append((CURRENT_FILE, value, self.getpos()[0]))


def resolve_local(source: Path, reference: str) -> Path | None:
    parsed = urlsplit(reference)
    if parsed.scheme or parsed.netloc or reference.startswith("//"):
        return None
    path = unquote(parsed.path)
    if not path:
        return None
    if path.startswith("/"):
        target = ROOT / path.lstrip("/")
    else:
        target = source.parent / path
    normalized = Path(posixpath.normpath(target.as_posix()))
    try:
        normalized.relative_to(ROOT)
    except ValueError:
        return None
    if normalized.is_dir():
        normalized = normalized / "index.html"
    return normalized


errors: list[str] = []
for CURRENT_FILE in sorted(ROOT.rglob("*.html")):
    parser = ReferenceParser()
    parser.feed(CURRENT_FILE.read_text(encoding="utf-8"))
    for source, reference, line in parser.references:
        if reference.startswith(("#", "mailto:", "tel:", "javascript:", "data:", "blob:")):
            continue
        target = resolve_local(source, reference)
        if target is not None and not target.exists():
            errors.append(f"{source.relative_to(ROOT)}:{line}: missing {reference}")

if errors:
    print("Local reference check failed:", file=sys.stderr)
    print("\n".join(errors), file=sys.stderr)
    sys.exit(1)

print(f"Local reference check passed for {len(list(ROOT.rglob('*.html')))} HTML files")
