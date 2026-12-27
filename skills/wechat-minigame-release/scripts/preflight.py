#!/usr/bin/env python3
"""Report local structure and file sizes for an already built WeChat Mini Game."""

import argparse
import json
import os
import posixpath
import re
from pathlib import Path, PurePosixPath


ASSET_SUFFIX = r"(?:png|jpe?g|webp|gif|svg|mp3|ogg|wav|aac|m4a|mp4|ttf|otf|woff2?|json|wasm(?:\.br)?|bin|atlas)"
ASSET_LITERAL = re.compile(
    rf"""(['"`])((?:/(?:[\w.@+-]+/)*|(?:[\w.@+-]+/)+)[\w.@+-]+\.{ASSET_SUFFIX})\1""",
    re.IGNORECASE,
)
RELATIVE_MODULE = re.compile(r"""\b(?:require\s*\(\s*|import\s*(?:\(\s*)?|from\s*)(['"])(\.\.?/[^'"\n]+)\1""")
MANIFEST_PATH = re.compile(rf"(?:[\w.@+-]+/)*[\w.@+-]+\.{ASSET_SUFFIX}", re.IGNORECASE)
ASSET_DIRS = {"assets", "audio", "fonts", "images", "res", "resources", "sounds", "sprites", "static", "textures"}
APP_ID = re.compile(r"wx[0-9a-f]{16}", re.IGNORECASE)
# The wx-prefixed value is also shipped in the native game starter's guest config.
TOURIST_IDS = {"touristappid", "wxdevtools", "wx6ac3f5090a6b99c5"}


def relative_path(value, label, *, allow_root=False, allow_leading_slash=False):
    if not isinstance(value, str) or not value or "\\" in value or "\x00" in value:
        raise ValueError(f"{label} must be a package path")
    if allow_leading_slash and value.startswith("/"):
        value = value[1:]
    path = PurePosixPath(value)
    if path.is_absolute() or ".." in path.parts or (not allow_root and not path.parts):
        raise ValueError(f"{label} must point inside the package")
    return path


def read_object(path):
    with path.open(encoding="utf-8-sig") as file:
        data = json.load(file)
    if not isinstance(data, dict):
        raise ValueError(f"{path.name} must contain a JSON object")
    return data


def inventory(root, errors):
    files = {}

    def propagate(error):
        raise error

    for folder, dirs, names in os.walk(root, onerror=propagate):
        for name in dirs + names:
            file = Path(folder) / name
            relative = PurePosixPath(file.relative_to(root).as_posix())
            if file.is_symlink():
                errors.append(f"symbolic link in build: {relative}")
                if name in dirs:
                    dirs.remove(name)
            elif name in names:
                if file.is_file():
                    files[relative] = file.stat().st_size
                else:
                    errors.append(f"non-regular file in build: {relative}")
    return files


def classify_appid(config):
    value = config.get("appid")
    flag = config.get("isGameTourist", False)
    if not isinstance(flag, bool):
        raise ValueError("isGameTourist must be a boolean")
    if flag and (value is None or value == ""):
        return "tourist"
    if isinstance(value, str):
        if value.lower() in TOURIST_IDS:
            return "tourist"
        if APP_ID.fullmatch(value):
            return "tourist" if flag else "formal_format_unverified"
    raise ValueError("appid must be a WeChat AppID or a recognized tourist value")


def get_subpackages(game, files):
    rows = game.get("subpackages", game.get("subPackages", []))
    if not isinstance(rows, list):
        raise ValueError("game.json subpackages must be an array")
    packages = {}
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("subpackage declaration must be an object")
        root = relative_path(row.get("root"), "subpackage root", allow_leading_slash=True)
        if any(root == other or root in other.parents or other in root.parents for other in packages):
            raise ValueError(f"overlapping subpackage roots: {root}")
        if (root == PurePosixPath("game.js") or
                not (root / "game.js" in files or root.suffix == ".js" and root in files)):
            raise ValueError(f"missing subpackage entry: {root} (game.js or a .js file)")
        packages[root] = 0
    return packages


def asset_candidates(source, value, subpackages):
    if value.startswith("/public/"):
        # Build-time asset indexes may keep the source image extension after conversion.
        if not value.endswith(".json"):
            return []
        packaged = PurePosixPath(value.removeprefix("/public/"))
        return [packaged, *(root / packaged for root in subpackages)]
    relative = PurePosixPath(posixpath.normpath(str(source.parent / value)))
    if value.startswith(("./", "../")):
        return [relative]
    packaged = PurePosixPath(value.lstrip("/"))
    if packaged.parts[0] in ASSET_DIRS or any(packaged.is_relative_to(root) for root in subpackages):
        return [packaged] if value.startswith("/") else [packaged, relative]
    return []


def manifest_paths(node):
    if isinstance(node, dict):
        for key, value in node.items():
            if key in {"file", "atlas", "src", "image"} and isinstance(value, str) and MANIFEST_PATH.fullmatch(value):
                yield value
            elif isinstance(value, (dict, list)):
                yield from manifest_paths(value)
    elif isinstance(node, list):
        for value in node:
            yield from manifest_paths(value)


def check_resources(root, files, subpackages, explicit_assets, errors):
    manifests = set()
    checked = 0
    for source in sorted(files):
        if source.suffix != ".js":
            continue
        text = (root / source).read_text(encoding="utf-8-sig")
        for value in sorted({match[2] for match in ASSET_LITERAL.finditer(text)}):
            candidates = asset_candidates(source, value, subpackages)
            if not candidates:
                continue
            checked += 1
            found = next((candidate for candidate in candidates if files.get(candidate, 0) > 0), None)
            if found is None:
                errors.append(f"{source}: missing or empty local resource {value}")
            elif found.suffix == ".json" and found.name not in {"game.json", "project.config.json"}:
                manifests.add(found)
        for value in sorted({match[2] for match in RELATIVE_MODULE.finditer(text)}):
            checked += 1
            module = asset_candidates(source, value, subpackages)[0]
            if all(candidate not in files for candidate in
                   (module, PurePosixPath(f"{module}.js"), PurePosixPath(f"{module}.json"), module / "index.js")):
                errors.append(f"{source}: missing local module {value}")

    for manifest in sorted(manifests):
        with (root / manifest).open(encoding="utf-8-sig") as file:
            data = json.load(file)
        for value in sorted(set(manifest_paths(data))):
            checked += 1
            resource = PurePosixPath(posixpath.normpath(str(manifest.parent / value)))
            if not files.get(resource, 0):
                errors.append(f"{manifest}: missing or empty local resource {value}")

    for value in explicit_assets:
        checked += 1
        if not files.get(relative_path(value, "--asset"), 0):
            errors.append(f"--asset: missing or empty local resource {value}")
    return checked


def preflight(root, explicit_assets, report):
    if not root.is_dir():
        raise ValueError("build directory does not exist")
    errors = report["errors"]
    files = inventory(root, errors)
    report["directory_bytes"] = sum(files.values())
    if PurePosixPath("project.config.json") not in files:
        raise ValueError("missing project.config.json at the import root")
    config = read_object(root / "project.config.json")
    if config.get("compileType") != "game":
        raise ValueError("project.config.json compileType must be game")
    report["appid_mode"] = classify_appid(config)
    code_root = relative_path(config.get("miniprogramRoot", "."), "miniprogramRoot", allow_root=True)
    report["code_root"] = str(code_root)
    code = {file.relative_to(code_root): size for file, size in files.items() if file.is_relative_to(code_root)}
    for entry in ("game.js", "game.json"):
        if not code.get(PurePosixPath(entry), 0):
            raise ValueError(f"missing or empty {entry} at the code root")
    game = read_object(root / code_root / "game.json")
    subpackages = get_subpackages(game, code)
    main = 0
    for file, size in code.items():
        subpackage = next((folder for folder in subpackages if file.is_relative_to(folder)), None)
        if subpackage is None:
            main += size
        else:
            subpackages[subpackage] += size
    report.update(
        local_main_bytes=main,
        local_subpackage_bytes={str(folder): size for folder, size in subpackages.items()},
        local_code_root_bytes=sum(code.values()),
        pack_options_configured=bool(config.get("packOptions")),
        private_project_config_present=PurePosixPath("project.private.config.json") in files,
    )
    report["resource_checks"] = check_resources(root / code_root, code, subpackages, explicit_assets, errors)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="directory imported by WeChat DevTools")
    parser.add_argument("--asset", action="append", default=[], help="required resource relative to the game code root (repeatable)")
    args = parser.parse_args()
    root = args.directory.resolve()
    report = {"directory": str(root), "official_package_bytes": None, "errors": []}
    try:
        preflight(root, args.asset, report)
    except (OSError, ValueError) as error:
        report["errors"].append(str(error))
    report["local_preflight"] = "failed" if report["errors"] else "passed"
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 1 if report["errors"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
