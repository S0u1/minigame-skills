"""Copy the project template and apply a new game's metadata."""

import argparse
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True

from _pack import ROOT, cli, json_text, read_object, validate_slug, validate_title

EXCLUDE = shutil.ignore_patterns(
    ".git", "node_modules", "dist", "dist-*", "release", "coverage", "artifacts",
    ".cache", ".vite", ".pytest_cache", ".mypy_cache", ".ruff_cache", ".DS_Store",
    "__pycache__", "*.pyc", "*.pyo",
)


def create_game(destination, slug, title, port):
    validate_slug(slug)
    title = validate_title(title)
    if port is not None and not 1 <= port <= 65535:
        raise ValueError("port must be between 1 and 65535")

    if destination.is_symlink():
        raise ValueError(f"Destination cannot be a symbolic link: {destination}")
    destination = destination.resolve()
    if destination == ROOT or ROOT in destination.parents:
        raise ValueError("Destination must be outside the starter directory")
    if destination.exists() and (not destination.is_dir() or any(destination.iterdir())):
        raise ValueError(f"Destination must be an empty directory or a new path: {destination}")

    destination.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=destination.parent) as temporary:
        project = Path(temporary) / "game"
        shutil.copytree(ROOT, project, ignore=EXCLUDE, symlinks=True)
        config_path = project / "game.config.json"
        config = read_object(config_path)
        config.update(slug=slug, title=title)
        if port is not None:
            config["devPort"] = port
        config_path.write_text(json_text(config), encoding="utf-8")

        package_path = project / "package.json"
        package = read_object(package_path)
        package["name"] = slug
        package_path.write_text(json_text(package), encoding="utf-8")

        lock_path = project / "package-lock.json"
        if lock_path.is_file():
            lock = read_object(lock_path)
            lock["name"] = slug
            root_package = lock.get("packages", {}).get("")
            if isinstance(root_package, dict):
                root_package["name"] = slug
            lock_path.write_text(json_text(lock), encoding="utf-8")

        project.rename(destination)
    print(f"Created {destination}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--slug", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--port", type=int)
    args = parser.parse_args()
    create_game(args.destination, args.slug, args.title, args.port)


if __name__ == "__main__":
    cli(main)
