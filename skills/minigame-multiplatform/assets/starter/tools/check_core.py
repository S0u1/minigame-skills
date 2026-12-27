"""Check the platform boundary of the TypeScript files under src/core."""

import re
from pathlib import Path

from _pack import ROOT, cli

CORE = ROOT / "src" / "core"
PLATFORM_TYPES = ROOT / "src" / "platform" / "types.ts"
BANNED = {
    "wx", "miniTool", "document", "window", "localStorage", "navigator", "fetch", "XMLHttpRequest",
}
BACKTICK = "`"
LEXEME = re.compile(
    r"""(?P<ignored>\s+|//[^\n]*|/\*.*?\*/)|(?P<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')"""
    r"""|(?P<identifier>[^\W\d][\w$]*|\$[\w$]*)|(?P<symbol>.)""",
    re.DOTALL,
)


def tokens(source):
    """Ignore comments and literal text while still checking template expressions."""
    position = 0

    def read_template():
        nonlocal position
        position += 1  # opening backtick
        while position < len(source):
            if source[position] == "\\":
                position += 2
            elif source[position] == BACKTICK:
                position += 1
                return
            elif source.startswith("${", position):
                position += 2
                yield from read_code(in_template=True)
            else:
                position += 1

    def read_code(in_template=False):
        nonlocal position
        depth = 0
        while position < len(source):
            if source[position] == BACKTICK:
                yield ("symbol", BACKTICK, position)
                yield from read_template()
                yield ("symbol", BACKTICK, position)
                continue
            match = LEXEME.match(source, position)
            start = position
            position = match.end()
            if match.lastgroup == "ignored":
                continue
            token = match.group()
            if in_template and token == "{":
                depth += 1
            if in_template and token == "}":
                if depth == 0:
                    return
                depth -= 1
            yield match.lastgroup, token, start

    return list(read_code())


def imports(code):
    def at(index):
        return code[index][1] if index < len(code) else ""

    def string(index):
        return at(index)[1:-1] if index < len(code) and code[index][0] == "string" else None

    for index, (_, keyword, start) in enumerate(code):
        if keyword not in {"import", "export", "require"} or (index > 0 and at(index - 1) == "."):
            continue
        current = index + 1
        if at(current) == "(" and keyword != "export":
            specifier = string(current + 1) if at(current + 2) in {")", ","} else None
            yield start, specifier, False
            continue
        if keyword == "require" or at(current) == ".":
            continue  # import.meta
        if keyword == "import" and string(current) is not None:
            yield start, string(current), False
            continue

        type_only = at(current) == "type" and at(current + 1) not in {"from", ",", "="}
        current += int(type_only)
        if keyword == "export" and at(current) not in {"{", "*"}:
            continue
        if keyword == "import" and at(current) not in {"{", "*"}:
            current += 1  # default binding
            if at(current) == ",":
                current += 1
        if at(current) == "{":
            while at(current) not in {"", "}"}:
                current += 1
            current += 1
        elif at(current) == "*":
            current += 1
            if at(current) == "as":
                current += 2
        if at(current) == "from":
            yield start, string(current + 1), type_only


def allowed_import(path, specifier, type_only):
    if not specifier or not specifier.startswith(("./", "../")):
        return False
    module, separator, query = specifier.partition("?")
    target = (path.parent / module).resolve()
    if not separator and target in {PLATFORM_TYPES, PLATFORM_TYPES.with_suffix("")}:
        return type_only
    return CORE in target.parents and (not separator or query == "raw")


def main():
    sources = sorted(path for path in CORE.rglob("*") if path.suffix in {".ts", ".tsx", ".js", ".jsx"})
    if not sources:
        raise ValueError("No source files found under src/core")
    errors = []
    for path in sources:
        source = path.read_text(encoding="utf-8")
        code = tokens(source)
        relative = path.relative_to(ROOT)

        def add_error(start, message):
            line = source.count("\n", 0, start) + 1
            errors.append(f"{relative}:{line}: {message}")

        for index, (kind, token, start) in enumerate(code):
            if kind == "identifier" and token in BANNED:
                following = [item[1] for item in code[index + 1:index + 3]]
                name = "window.toy" if token == "window" and following == [".", "toy"] else token
                add_error(start, f"platform API {name} is not allowed in core")
            elif kind == "string" and token[1:-1] in BANNED and index >= 2:
                if code[index - 2][1] in {"globalThis", "self"} and code[index - 1][1] == "[":
                    add_error(start, f"platform API {token[1:-1]} is not allowed in core")
        for start, specifier, type_only in imports(code):
            if not allowed_import(path, specifier, type_only):
                name = specifier if specifier is not None else "(computed)"
                add_error(start, f"import {name} must target core or be a type-only import from platform/types")
    if errors:
        raise ValueError("\n".join(errors))
    print(f"src/core: platform boundary check passed ({len(sources)} files)")


if __name__ == "__main__":
    cli(main)
