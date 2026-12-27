"""Check the Chinese copy in src/core/text.ts, which is read as raw JSON."""

import json

from _pack import ASCII_LETTER, ROOT, cli, read_object, validate_title


def main():
    validate_title(read_object(ROOT / "game.config.json").get("title"))
    path = ROOT / "src" / "core" / "text.ts"
    source = path.read_text(encoding="utf-8")
    letter = ASCII_LETTER.search(source)
    if letter:
        line = source.count("\n", 0, letter.start()) + 1
        raise ValueError(f"src/core/text.ts:{line}: ASCII letters are not allowed")
    copy = json.loads(source)
    if not isinstance(copy, list) or not copy:
        raise ValueError("src/core/text.ts must contain a nonempty JSON array")

    def check_entry(value):
        if isinstance(value, str) and value.strip():
            return
        if isinstance(value, dict) and value:
            for key, item in value.items():
                check_entry(key)
                check_entry(item)
            return
        raise ValueError("src/core/text.ts entries must be nonempty strings or objects of strings")

    for entry in copy:
        check_entry(entry)
    print("src/core/text.ts: copy check passed")


if __name__ == "__main__":
    cli(main)
