from contextlib import redirect_stdout
from io import StringIO
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import check_tools


class CheckToolsTest(unittest.TestCase):
    """Runs against an empty fake home and PATH, so the real machine never matters."""

    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.home = Path(directory.name)
        self.bin = self.home / "bin"
        self.bin.mkdir()
        for patcher in (
            patch.dict(os.environ, {"HOME": str(self.home), "USERPROFILE": str(self.home), "PATH": str(self.bin)}),
            patch.object(check_tools, "WECHAT_DEVTOOLS", self.home / "devtools.app"),
            patch.object(check_tools.sys, "platform", "darwin"),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def command(self, name, body="exit 99", folder=None):
        folder = folder or self.bin
        folder.mkdir(parents=True, exist_ok=True)
        path = folder / name
        path.write_text(f"#!/bin/sh\n{body}\n")
        path.chmod(0o755)

    def skill(self, root, name):
        folder = self.home / root / name
        folder.mkdir(parents=True)
        (folder / "SKILL.md").write_text("---\n---\n")

    def run_check(self, *platforms):
        output = StringIO()
        with redirect_stdout(output):
            code = check_tools.main(list(platforms))
        return code, output.getvalue()

    def test_bare_machine_lists_every_fix(self):
        code, output = self.run_check(*check_tools.PLATFORMS)
        self.assertEqual(code, 1)
        self.assertNotIn("[有]", output)
        for title, items in check_tools.PLATFORMS.values():
            self.assertIn(title, output)
            for _, name, _, install in items:
                self.assertIn(name, output)
                self.assertIn(install, output)
        self.assertIn("缺 15 项", output)  # node is shared by five platforms and counted once

    def test_only_named_platforms_are_checked(self):
        _, output = self.run_check("itch")
        self.assertIn("butler", output)
        for other in ("小红书", "toy", "taptap", "node"):
            self.assertNotIn(other, output)

    def test_ready_platform_passes_without_running_the_cli(self):
        marker = self.home / "ran"
        self.command("node", "echo v22.22.2")
        self.command("toy", f'echo ran > "{marker}"')
        self.skill(".agents/skills", "toy")
        self.skill(".claude/skills", "toy")
        code, output = self.run_check("toy")
        self.assertEqual(code, 0, output)
        self.assertIn("工具齐了", output)
        self.assertFalse(marker.exists())

    def test_node_versions(self):
        for version, state in {
            "v18.20.0": "缺", "v20.18.9": "缺", "v20.19.0": "有", "v21.7.0": "缺",
            "v22.11.0": "缺", "v22.12.0": "有", "v24.1.0": "有", "unexpected": "缺",
        }.items():
            with self.subTest(version):
                self.command("node", f"echo {version}")
                self.assertEqual(check_tools.check_node("")[0], state)

    def test_skill_seen_by_one_agent_is_a_reminder(self):
        self.skill(".claude/skills", "itch-publish")
        self.skill(".agents/skills", "toy")
        self.assertIn("只有 Claude 能用", check_tools.check_skill("itch-publish", "x")[1])
        state, note, fix = check_tools.check_skill("toy", "x")
        self.assertEqual((state, note), ("提醒", "只有 Codex 能用，Claude 看不到"))
        self.assertIn("ln -s", fix)

    def test_broken_skill_link_is_missing(self):
        folder = self.home / ".claude/skills"
        folder.mkdir(parents=True)
        (folder / "toy").symlink_to(self.home / "gone")
        self.assertEqual(check_tools.check_skill("toy", "x")[0], "缺")

    def test_command_outside_path_is_a_reminder(self):
        self.command("toy", folder=self.home / ".local/bin")
        self.assertEqual(check_tools.check_command("toy", "x")[0], "提醒")

    def test_bundled_skill_points_to_the_package(self):
        _, output = self.run_check("wechat")
        self.assertIn("把安装包 skills 文件夹里的 wechat-minigame-release 复制到", output)

    def test_unknown_platform_is_rejected(self):
        with self.assertRaises(SystemExit) as error, patch("sys.stderr", StringIO()):
            self.run_check("steam")
        self.assertEqual(error.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
