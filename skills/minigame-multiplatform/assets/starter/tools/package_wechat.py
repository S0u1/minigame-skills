"""Add WeChat project metadata and audit local main and total package sizes."""

import os
import re
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory

from _pack import MIB, ROOT, build_files, cli, json_text, read_object, require_entry, validate_slug

TOURIST_APPID = "wx6ac3f5090a6b99c5"


def subpackage_roots(game, sizes):
    declarations = game.get("subpackages", game.get("subPackages", []))
    if not isinstance(declarations, list):
        raise ValueError("game.json subpackages must be an array")
    roots = []
    for entry in declarations:
        name = entry.get("root") if isinstance(entry, dict) else None
        if not isinstance(name, str) or "\\" in name:
            raise ValueError("Invalid WeChat subpackage root")
        relative = PurePosixPath(name.strip("/"))
        if not relative.parts or any(part in {".", ".."} for part in relative.parts):
            raise ValueError(f"Invalid WeChat subpackage root: {name}")
        root = Path(relative)
        if any(root == other or root in other.parents or other in root.parents for other in roots):
            raise ValueError(f"Overlapping WeChat subpackage roots: {name}")
        has_directory_entry = sizes.get(root / "game.js", 0) > 0
        has_file_entry = root != Path("game.js") and root.suffix == ".js" and sizes.get(root, 0) > 0
        if not (has_directory_entry or has_file_entry):
            raise ValueError(f"Missing WeChat subpackage entry: {name}")
        roots.append(root)
    return roots


def main():
    build = ROOT / "dist-wechat"
    files = build_files(build)
    require_entry(build, files, "game.js")
    config = read_object(ROOT / "game.config.json")
    orientation = config.get("orientation", "portrait")
    if orientation not in ("portrait", "landscape"):
        raise ValueError("orientation must be portrait or landscape")
    appid = os.environ.get("WECHAT_APPID") or config.get("wechatAppId") or TOURIST_APPID
    if not isinstance(appid, str) or not re.fullmatch(r"wx[0-9a-f]{16}", appid):
        raise ValueError("WECHAT_APPID or wechatAppId must have the format wx + 16 hexadecimal characters")

    game_path = build / "game.json"
    game = read_object(game_path) if game_path.exists() else {}
    game["deviceOrientation"] = orientation
    project = {"compileType": "game", "projectname": validate_slug(config.get("slug")), "appid": appid}
    if appid == TOURIST_APPID:
        project["isGameTourist"] = True
    generated = {"game.json": json_text(game), "project.config.json": json_text(project)}
    sizes = {file: (build / file).stat().st_size for file in files}
    sizes.update({Path(file): len(data.encode("utf-8")) for file, data in generated.items()})
    roots = subpackage_roots(game, sizes)
    main_bytes = sum(
        size for file, size in sizes.items()
        if not any(file == root or root in file.parents for root in roots)
    )
    total_bytes = sum(sizes.values())
    if main_bytes > 4 * MIB:
        raise ValueError(f"WeChat main package exceeds 4 MiB: {main_bytes:,} bytes")
    if total_bytes > 30 * MIB:
        raise ValueError(f"WeChat total package exceeds 30 MiB: {total_bytes:,} bytes")
    with TemporaryDirectory(dir=build) as staging:
        for name, data in generated.items():
            (Path(staging) / name).write_text(data, encoding="utf-8")
        for name in generated:
            (Path(staging) / name).replace(build / name)
    print(f"{build.name}: local main package {main_bytes:,} bytes, total {total_bytes:,} bytes")


if __name__ == "__main__":
    cli(main)
