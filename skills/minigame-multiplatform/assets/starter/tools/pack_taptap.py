"""Pack dist-taptap under one slug directory in a verified ZIP."""

from _pack import ROOT, build_files, cli, require_entry, write_archive


def main():
    build = ROOT / "dist-taptap"
    files = build_files(build)
    require_entry(build, files)
    write_archive(build, files, platform="taptap", wrapped=True)


if __name__ == "__main__":
    cli(main)
