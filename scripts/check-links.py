from __future__ import annotations

import html.parser
import pathlib
import sys
import urllib.parse


ROOT = pathlib.Path(__file__).resolve().parents[1]


class AssetParser(html.parser.HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.references: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for key, value in attrs:
            if key in {"href", "src"} and value:
                self.references.append(value)


def main() -> int:
    missing: list[str] = []
    html_files = sorted(ROOT.rglob("*.html"))
    for html_file in html_files:
        parser = AssetParser()
        parser.feed(html_file.read_text(encoding="utf-8"))
        for raw in parser.references:
            parsed = urllib.parse.urlparse(raw)
            if parsed.scheme or raw.startswith(("#", "//")):
                continue
            target = (html_file.parent / urllib.parse.unquote(parsed.path)).resolve()
            if not target.is_file() or ROOT not in target.parents:
                missing.append(f"{html_file.relative_to(ROOT)} -> {raw}")
    if missing:
        print("Missing local assets:")
        print("\n".join(missing))
        return 1
    print(f"Static asset check passed: {len(html_files)} HTML files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
