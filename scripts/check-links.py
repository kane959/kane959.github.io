#!/usr/bin/env python3
"""Check local site references without making network requests.

The checker covers HTML attributes, CSS ``url(...)`` values, literal
JavaScript path values, a small safe subset of string concatenation used by
the site, and same-document or cross-document HTML fragments. It never
executes JavaScript or fetches an external URL.
"""
from __future__ import annotations

import posixpath
import re
import sys
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
HTML_SUFFIXES = {".html", ".htm"}
PATH_SUFFIXES = {
    ".css", ".gif", ".html", ".ico", ".jpeg", ".jpg", ".js", ".json",
    ".mp3", ".mp4", ".png", ".svg", ".webp", ".woff", ".woff2",
}
SKIPPED_SCHEMES = {"blob", "data", "javascript", "mailto", "tel"}
CSS_URL_RE = re.compile(r"url\(\s*(['\"]?)(.*?)\1\s*\)", re.IGNORECASE | re.DOTALL)
STRING_RE = re.compile(r"(?P<quote>['\"])(?P<value>(?:\\.|(?! (?P=quote)).)*)(?P=quote)", re.X | re.DOTALL)
CONCAT_RE = re.compile(
    r"(?P<quote>['\"])(?P<prefix>[^'\"]*)(?P=quote)\s*\+\s*"
    r"(?P<object>[A-Za-z_$][\w$]*)\.(?P<property>[A-Za-z_$][\w$]*)\s*\+\s*"
    r"(?P<suffix_quote>['\"])(?P<suffix>[^'\"]*)(?P=suffix_quote)"
)
REPLACE_RE = re.compile(
    r"(?P<quote>['\"])(?P<prefix>[^'\"]*)(?P=quote)\s*\+\s*"
    r"(?P<object>[A-Za-z_$][\w$]*)\.(?P<property>[A-Za-z_$][\w$]*)\.replace\("
    r"\s*/(?P<pattern>[^/]*)/[a-z]*\s*,\s*"
    r"(?P<replacement_quote>['\"])(?P<replacement>.*?)(?P=replacement_quote)\s*\)"
)


@dataclass(frozen=True)
class Reference:
    source: Path
    value: str
    line: int
    kind: str


class ReferenceParser(HTMLParser):
    """Collect HTML references and ids without interpreting browser behavior."""

    def __init__(self, source: Path) -> None:
        super().__init__(convert_charrefs=True)
        self.source = source
        self.references: list[Reference] = []
        self.ids: set[str] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for name, value in attrs:
            name = name.lower()
            if name == "id" and value:
                self.ids.add(value)
            elif name in {"href", "src", "srcset", "poster", "action"} and value:
                self.references.append(Reference(self.source, value, self.getpos()[0], name))


def line_number(text: str, offset: int) -> int:
    return text.count("\n", 0, offset) + 1


def is_external_or_skipped(reference: str) -> bool:
    parsed = urlsplit(reference.strip())
    return (
        not reference.strip()
        or parsed.scheme.lower() in SKIPPED_SCHEMES
        or bool(parsed.scheme)
        or bool(parsed.netloc)
        or reference.lstrip().startswith("//")
    )


def resolve_local(source: Path, reference: str) -> Path | None:
    parsed = urlsplit(reference.strip())
    if is_external_or_skipped(reference):
        return None
    path = unquote(parsed.path)
    if not path:
        return None
    target = ROOT / path.lstrip("/") if path.startswith("/") else source.parent / path
    normalized = Path(posixpath.normpath(target.as_posix()))
    try:
        normalized.relative_to(ROOT)
    except ValueError:
        return None
    if normalized.is_dir():
        normalized /= "index.html"
    return normalized


def exact_exists(path: Path) -> bool:
    """Check existence with exact casing so Windows matches Linux CI behavior."""
    if not path.exists():
        return False
    try:
        relative = path.relative_to(ROOT)
    except ValueError:
        return False
    current = ROOT
    for part in relative.parts:
        if part not in {child.name for child in current.iterdir()}:
            return False
        current /= part
    return True


def parse_srcset(value: str) -> list[str]:
    """Return URL candidates from a standard comma-separated srcset value."""
    return [candidate.strip().split()[0] for candidate in value.split(",") if candidate.strip()]


def property_values(text: str, property_name: str) -> list[str]:
    pattern = re.compile(
        rf"(?:^|[{{,])\s*{re.escape(property_name)}\s*:\s*(['\"])(.*?)\1",
        re.DOTALL,
    )
    return [match.group(2) for match in pattern.finditer(text)]


def path_literal(value: str, text: str, end: int) -> bool:
    value = value.strip()
    if (
        "/" not in value
        or any(character in value for character in "<>\r\n\"'")
        or is_external_or_skipped(value)
        or value.startswith("#")
        or value.startswith("about:")
    ):
        return False
    suffix = Path(urlsplit(value).path).suffix.lower()
    if not (value.endswith("/") or suffix in PATH_SUFFIXES or value.startswith(("./", "../", "/"))):
        return False
    return not re.match(r"\s*\+", text[end:])


def add_reference(errors: list[str], reference: Reference, ids_by_file: dict[Path, set[str]]) -> None:
    value = reference.value.strip()
    parsed = urlsplit(value)
    if is_external_or_skipped(value):
        return
    if value.startswith("#"):
        if parsed.fragment and parsed.fragment not in ids_by_file.get(reference.source, set()):
            errors.append(f"{reference.source.relative_to(ROOT)}:{reference.line}: missing anchor {value}")
        return

    target = resolve_local(reference.source, value)
    if target is None:
        return
    if not exact_exists(target):
        errors.append(f"{reference.source.relative_to(ROOT)}:{reference.line}: missing {value}")
        return
    if parsed.fragment and target.suffix.lower() in HTML_SUFFIXES:
        if parsed.fragment not in ids_by_file.get(target, set()):
            errors.append(f"{reference.source.relative_to(ROOT)}:{reference.line}: missing anchor {value}")


def check_css(source: Path, text: str, errors: list[str]) -> None:
    for match in CSS_URL_RE.finditer(text):
        value = match.group(2).strip()
        if is_external_or_skipped(value) or value.startswith("#"):
            continue
        add_reference(errors, Reference(source, value, line_number(text, match.start()), "css"), {})


def check_dynamic_javascript(source: Path, text: str, errors: list[str]) -> None:
    """Check path expressions that can be resolved from static object values."""
    for match in CONCAT_RE.finditer(text):
        for value in property_values(text, match.group("property")):
            reference = match.group("prefix") + value + match.group("suffix")
            if path_literal(reference, "", len(reference)):
                add_reference(errors, Reference(source, reference, line_number(text, match.start()), "javascript"), {})

    for match in REPLACE_RE.finditer(text):
        try:
            replacement_pattern = re.compile(match.group("pattern"), re.IGNORECASE)
        except re.error:
            continue
        for value in property_values(text, match.group("property")):
            transformed = replacement_pattern.sub(match.group("replacement"), value)
            reference = match.group("prefix") + transformed
            if path_literal(reference, "", len(reference)):
                add_reference(errors, Reference(source, reference, line_number(text, match.start()), "javascript"), {})

    for match in STRING_RE.finditer(text):
        value = match.group("value")
        if path_literal(value, text, match.end()):
            add_reference(errors, Reference(source, value, line_number(text, match.start()), "javascript"), {})


def collect_site() -> tuple[list[Reference], dict[Path, set[str]], list[tuple[Path, str]]]:
    references: list[Reference] = []
    ids_by_file: dict[Path, set[str]] = {}
    source_texts: list[tuple[Path, str]] = []
    for source in sorted(ROOT.rglob("*.html")):
        text = source.read_text(encoding="utf-8")
        parser = ReferenceParser(source)
        parser.feed(text)
        ids_by_file[source] = parser.ids
        references.extend(parser.references)
        source_texts.append((source, text))
    return references, ids_by_file, source_texts


def main() -> int:
    errors: list[str] = []
    references, ids_by_file, source_texts = collect_site()
    for reference in references:
        values = parse_srcset(reference.value) if reference.kind == "srcset" else [reference.value]
        for value in values:
            add_reference(errors, Reference(reference.source, value, reference.line, reference.kind), ids_by_file)

    for source, text in source_texts:
        for style_match in re.finditer(r"<style\b[^>]*>(.*?)</style\s*>", text, re.IGNORECASE | re.DOTALL):
            check_css(source, style_match.group(1), errors)
        for script_match in re.finditer(r"<script\b[^>]*>(.*?)</script\s*>", text, re.IGNORECASE | re.DOTALL):
            check_dynamic_javascript(source, script_match.group(1), errors)

    for source in sorted(ROOT.rglob("*.js")):
        check_dynamic_javascript(source, source.read_text(encoding="utf-8"), errors)

    for source in sorted(ROOT.rglob("*.css")):
        check_css(source, source.read_text(encoding="utf-8"), errors)

    if errors:
        print("Local reference check failed:", file=sys.stderr)
        print("\n".join(sorted(set(errors))), file=sys.stderr)
        return 1

    html_count = sum(1 for _ in ROOT.rglob("*.html"))
    css_count = sum(1 for _ in ROOT.rglob("*.css"))
    print(f"Local reference check passed for {html_count} HTML files and {css_count} CSS files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
