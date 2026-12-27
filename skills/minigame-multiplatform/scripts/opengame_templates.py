#!/usr/bin/env python3
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile


REPO = "https://github.com/nexu-io/opengame"
COMMIT = "d0421e2ca4a484c2b5597f6c7e085e9a1dc92333"
DEFAULT_DIR = Path.home() / ".cache/minigame-multiplatform/opengame"
GAMES_DIR = Path("templates/games")
INDEX_PATH = Path(__file__).resolve().parents[1] / "references/opengame-templates.json"


def git(directory, *args):
    return subprocess.run(
        ["git", "-C", str(directory), *args],
        check=True,
        capture_output=True,
        text=True,
        env={**os.environ, "GIT_LFS_SKIP_SMUDGE": "1"},
    ).stdout.strip()


def sync(directory, repo):
    directory = directory.resolve()
    if directory.exists():
        try:
            root = git(directory, "rev-parse", "--show-toplevel")
        except subprocess.CalledProcessError as exc:
            raise ValueError(f"目标目录已存在，但不是可校验的 Git 工作树：{directory}") from exc
        if Path(root).resolve() != directory:
            raise ValueError(f"目标目录已存在，但不是 Git 工作树的根目录：{directory}")
        head = git(directory, "rev-parse", "HEAD")
        if head != COMMIT:
            raise ValueError(f"{directory} 当前为 {head}，需要 {COMMIT}。请指定新目录。")
        return

    directory.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".opengame-", dir=directory.parent) as temp:
        checkout = Path(temp) / "checkout"
        checkout.mkdir()
        git(checkout, "init")
        git(checkout, "sparse-checkout", "set", "--no-cone", "/templates/games/")
        git(checkout, "fetch", "--depth=1", "--no-tags", "--", repo, COMMIT)
        git(checkout, "checkout", "--detach", COMMIT)
        checkout.rename(directory)


def build_index(source, output):
    manifests = sorted(source.glob("*/game.json"))
    if not manifests:
        raise ValueError(f"{source} 中没有模板的 game.json。请指定 templates/games 目录。")

    records = []
    for manifest in manifests:
        data = json.loads(manifest.read_text(encoding="utf-8"))
        chinese = (data.get("i18n") or {}).get("zh-CN") or {}
        record = {
            key: data.get(key)
            for key in ("id", "title", "description", "genre", "style", "orientation", "controls", "tags", "entry")
        }
        record.update(
            genre_id=data.get("genreId"),
            zh_title=chinese.get("title"),
            zh_description=chinese.get("description"),
            zh_controls=chinese.get("controls"),
            has_logic=(manifest.parent / "logic.js").is_file(),
            license_field="license" in data or "source" in data,
        )
        records.append(record)

    records.sort(key=lambda row: (row["id"] is None, row["id"] or ""))
    output.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return len(records)


def search(index, genre=None, orientation=None, query=None):
    records = json.loads(index.read_text(encoding="utf-8"))
    keywords = query.casefold().split() if query else []
    for record in records:
        genres = [(record.get(key) or "").casefold() for key in ("genre", "genre_id")]
        if genre and genre.casefold() not in genres:
            continue
        if orientation and record.get("orientation") != orientation:
            continue
        fields = [
            record.get(key) or ""
            for key in ("title", "zh_title", "description", "zh_description", "controls", "zh_controls")
        ]
        fields.extend(record.get("tags") or [])
        searchable = "\n".join(fields).casefold()
        if all(keyword in searchable for keyword in keywords):
            yield record


def main(argv=None):
    parser = argparse.ArgumentParser(description="同步、生成和查询固定版本的 OpenGame 玩法模板索引。")
    commands = parser.add_subparsers(dest="command", required=True)

    sync_parser = commands.add_parser("sync", help="稀疏检出固定提交，可用本地仓库离线验证")
    sync_parser.description = (
        f"从 GitHub 稀疏检出 templates/games，固定在 {COMMIT}，跳过 Git LFS 素材。"
        "已有目录只校验提交。用 --repo 指定本地仓库的绝对路径可离线运行。"
    )
    sync_parser.add_argument("--dir", type=Path, default=DEFAULT_DIR, help=f"检出目录，默认 {DEFAULT_DIR}")
    sync_parser.add_argument("--repo", default=REPO, help="Git 源，默认 OpenGame 上游地址")

    index_parser = commands.add_parser("index", help="读取模板元数据并重建索引")
    index_parser.add_argument("--src", type=Path, default=DEFAULT_DIR / GAMES_DIR, help="templates/games 目录")

    search_parser = commands.add_parser("search", help="查询索引，无需检出模板")
    search_parser.add_argument("--genre", help="类型，如 puzzle")
    search_parser.add_argument("--orientation", choices=("portrait", "landscape"), help="屏幕方向")
    search_parser.add_argument("--q", help="查标题、介绍、操作和标签，空格分隔的词须全部匹配")
    search_parser.add_argument("--dir", type=Path, default=DEFAULT_DIR, help="模板检出的仓库根目录，用于显示路径")

    args = parser.parse_args(argv)
    try:
        if args.command == "sync":
            sync(args.dir, args.repo)
            print(f"固定提交 {COMMIT}  {args.dir.resolve()}")
        elif args.command == "index":
            count = build_index(args.src, INDEX_PATH)
            print(f"已生成 {count} 条  {INDEX_PATH}")
        else:
            directory = args.dir.resolve() / GAMES_DIR
            for record in search(INDEX_PATH, args.genre, args.orientation, args.q):
                template_id = record["id"]
                print("\t".join((
                    template_id or "—",
                    record["zh_title"] or record["title"] or "—",
                    record["genre_id"] or record["genre"] or "—",
                    record["orientation"] or "—",
                    record["zh_controls"] or record["controls"] or "—",
                    str(directory / template_id) if template_id else "—",
                )))
    except (OSError, ValueError) as exc:
        parser.exit(1, f"错误：{exc}\n")
    except subprocess.CalledProcessError as exc:
        parser.exit(1, f"Git 执行失败：{exc.stderr.strip()}\n")


if __name__ == "__main__":
    main()
