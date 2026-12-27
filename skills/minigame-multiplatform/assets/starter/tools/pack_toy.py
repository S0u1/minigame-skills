"""Pack dist-toy and check references under the Toy subpath."""

import re
from html.parser import HTMLParser
from urllib.parse import urlsplit

from _pack import MIB, ROOT, build_files, cli, require_entry, write_archive

OFFICIAL_SDK = "s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"
CSS_URL = re.compile(
    r"""(?<![\w-])url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)]+))\s*\)""",
    re.IGNORECASE,
)
CSS_IMPORT = re.compile(r"""@import\s+(["'])([^"']+)\1""", re.IGNORECASE)
JS_REFERENCE = re.compile(
    r"""(?<![\w$-])["'`]?(?:src|href|url)["'`]?\s*(?:=(?!=)|:)\s*(["'`])([^"'\x60\n]+)\1"""
)
JS_ATTRIBUTE = re.compile(r"""\.setAttribute\(\s*(["'])(?:src|href|url)\1\s*,\s*(["'`])([^"'\x60\n]+)\2""")
JS_URL = re.compile(r"""\b(?:new\s+URL|url)\(\s*(["'`])([^"'\x60\n]+)\1""")
EXTERNAL = re.compile(r"""["'`]((?:https?:)?//[^"'\x60\s<>)]+)["'`]""")


def css_references(source):
    values = [next(value for value in match.groups() if value is not None) for match in CSS_URL.finditer(source)]
    values.extend(match[2] for match in CSS_IMPORT.finditer(source))
    return values


def js_references(source):
    values = [match[2] for match in JS_REFERENCE.finditer(source)]
    values.extend(match[3] for match in JS_ATTRIBUTE.finditer(source))
    values.extend(match[2] for match in JS_URL.finditer(source))
    return values + css_references(source) + EXTERNAL.findall(source)


class PageReferences(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references = []
        self.embedded = None

    def handle_starttag(self, tag, attrs):
        if tag in {"style", "script"}:
            self.embedded = tag
        for name, value in attrs:
            if value is not None:
                if name in {"src", "href", "url"}:
                    self.references.append(value)
                elif name == "style":
                    self.references.extend(css_references(value))

    def handle_endtag(self, tag):
        if self.embedded == tag:
            self.embedded = None

    def handle_data(self, data):
        if self.embedded == "style":
            self.references.extend(css_references(data))
        elif self.embedded == "script":
            self.references.extend(js_references(data))


def references(file):
    source = file.read_text(encoding="utf-8")
    if file.suffix.lower() == ".html":
        parser = PageReferences()
        parser.feed(source)
        parser.close()
        return parser.references
    if file.suffix.lower() == ".css":
        return css_references(source)
    return js_references(source)


def main():
    build = ROOT / "dist-toy"
    files = build_files(build)
    require_entry(build, files)
    if (build / "index.html").stat().st_size > MIB:
        raise ValueError("dist-toy/index.html exceeds 1 MiB")
    for file in files:
        if file.suffix.lower() not in {".html", ".css", ".js"}:
            continue
        for url in sorted({value.strip() for value in references(build / file)}):
            if url.startswith("/") and not url.startswith("//"):
                raise ValueError(f"{file}: use a relative path for {url}")
            if url.lower().startswith(("http://", "https://", "//")):
                parsed = urlsplit(url)
                if parsed.netloc + parsed.path != OFFICIAL_SDK:
                    print(f"WARNING: {file}: external reference {url}")
    write_archive(build, files, platform="toy", max_bytes=50 * MIB)


if __name__ == "__main__":
    cli(main)
