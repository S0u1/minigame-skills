"""Shared checks for local build artifacts."""

import json
import re
import unicodedata
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
MIB = 1024 * 1024
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ASCII_LETTER = re.compile(r"[A-Za-z]")


def read_object(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"{path.name} must contain a JSON object")
    return data


def json_text(data):
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


def validate_slug(value):
    if not isinstance(value, str) or len(value) > 64 or not SLUG.fullmatch(value):
        raise ValueError("slug must use lowercase letters, digits and single hyphens (1–64 characters)")
    return value


def validate_title(value):
    if not isinstance(value, str) or ASCII_LETTER.search(value) or not any(
        unicodedata.name(character, "").startswith(("CJK UNIFIED IDEOGRAPH-", "CJK COMPATIBILITY IDEOGRAPH-"))
        for character in value
    ):
        raise ValueError("title must contain Chinese characters and cannot contain ASCII letters")
    return value.strip()


def build_files(build):
    if build.is_symlink() or not build.is_dir():
        raise ValueError(f"Missing or invalid build directory: {build.name}")
    files = []
    for path in sorted(build.rglob("*")):
        relative = path.relative_to(build)
        if path.is_symlink() or any(
            part.startswith(".") or part in {"node_modules", "__MACOSX"}
            for part in relative.parts
        ) or "\\" in relative.as_posix():
            raise ValueError(f"Unsupported path in {build.name}: {relative}")
        if path.is_dir():
            continue
        if not path.is_file():
            raise ValueError(f"Unsupported file in {build.name}: {relative}")
        files.append(relative)
    return files


def require_entry(build, files, name="index.html"):
    if Path(name) not in files or (build / name).stat().st_size == 0:
        raise ValueError(f"Missing or empty {build.name}/{name}")


def write_archive(build, files, *, platform, max_bytes=None, warn_bytes=None, wrapped=False):
    slug = validate_slug(read_object(ROOT / "game.config.json").get("slug"))
    output = ROOT / "release" / f"{slug}-{platform}.zip"
    output.parent.mkdir(parents=True, exist_ok=True)
    prefix = f"{slug}/" if wrapped else ""
    names = [prefix + file.as_posix() for file in files]
    with TemporaryDirectory(dir=output.parent) as staging:
        archive = Path(staging) / output.name
        with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=9) as package:
            for file, name in zip(files, names):
                package.write(build / file, name)
        size = archive.stat().st_size
        if max_bytes is not None and size > max_bytes:
            raise ValueError(f"{platform} ZIP exceeds {max_bytes // MIB} MiB: {size:,} bytes")
        with ZipFile(archive) as package:
            if package.namelist() != names or package.testzip() is not None:
                raise ValueError(f"Invalid ZIP: {output.name}")
            if wrapped and (
                f"{slug}/index.html" not in package.namelist()
                or {name.split("/", 1)[0] for name in package.namelist()} != {slug}
            ):
                raise ValueError(f"ZIP must contain only the top-level {slug}/ directory")
        archive.replace(output)
    if warn_bytes is not None and size > warn_bytes:
        print(f"WARNING: {platform} ZIP exceeds {warn_bytes // MIB} MiB: {size:,} bytes")
    print(f"{output.relative_to(ROOT)}: {len(files)} files, {size:,} bytes")


def cli(main):
    try:
        main()
    except (OSError, ValueError) as error:
        raise SystemExit(str(error)) from None
