"""Pack dist-xhs as a root-level offline mini-tool ZIP."""

from _pack import MIB, ROOT, build_files, cli, require_entry, write_archive

ALLOWED_SUFFIXES = {
    ".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".gif",
    ".webp", ".svg", ".woff", ".woff2", ".json",
    ".mp3", ".m4a", ".aac", ".wav", ".mp4",
}
# The platform rejects packages with more files; minitool-zip-builder's audit does not count them.
MAX_FILES = 200


def main():
    build = ROOT / "dist-xhs"
    files = build_files(build)
    require_entry(build, files)
    for file in files:
        suffix = file.suffix.lower()
        if suffix not in ALLOWED_SUFFIXES or (suffix == ".html" and file.as_posix() != "index.html"):
            raise ValueError(f"Unsupported file in dist-xhs: {file}")
    if len(files) > MAX_FILES:
        raise ValueError(f"xhs package has {len(files)} files; the platform allows at most {MAX_FILES}")
    write_archive(build, files, platform="xhs", max_bytes=10 * MIB, warn_bytes=2 * MIB)


if __name__ == "__main__":
    cli(main)
