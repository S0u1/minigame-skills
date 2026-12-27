"""Run the local tooling against isolated build and source fixtures."""

import json
import os
import shutil
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

STARTER = Path(__file__).resolve().parents[1]
MIB = 1024 * 1024


class ToolTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        self.project = self.directory / "game"
        shutil.copytree(STARTER / "tools", self.project / "tools", ignore=shutil.ignore_patterns("__pycache__"))
        self.config = {"slug": "test-game", "title": "测试游戏", "devPort": 5173, "orientation": "landscape"}
        self.write("game.config.json", json.dumps(self.config))
        self.write("package.json", '{"name":"starter","private":true}')

    def write(self, relative, content):
        path = self.project / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    def run_tool(self, tool, *args, success=True, appid=None):
        environment = os.environ.copy()
        environment.pop("WECHAT_APPID", None)
        if appid is not None:
            environment["WECHAT_APPID"] = appid
        result = subprocess.run(
            [sys.executable, f"tools/{tool}.py", *args], cwd=self.project,
            text=True, capture_output=True, env=environment, check=False,
        )
        output = result.stdout + result.stderr
        if success:
            self.assertEqual(result.returncode, 0, output)
        else:
            self.assertNotEqual(result.returncode, 0, output)
        return output

    def archive_names(self, platform):
        with ZipFile(self.project / "release" / f"test-game-{platform}.zip") as archive:
            self.assertIsNone(archive.testzip())
            return archive.namelist()

    def test_xhs_zip_and_size_warning(self):
        self.write("dist-xhs/index.html", "<title>测试</title>")
        self.write("dist-xhs/assets/app.js", "void 0")
        self.run_tool("pack_xhs")
        self.assertEqual(self.archive_names("xhs"), ["assets/app.js", "index.html"])
        release = self.project / "release/test-game-xhs.zip"
        (self.project / "dist-xhs/assets/large.png").write_bytes(os.urandom(2 * MIB))
        self.assertIn("WARNING", self.run_tool("pack_xhs"))
        prior_release_size = release.stat().st_size
        (self.project / "dist-xhs/assets/large.png").write_bytes(os.urandom(10 * MIB))
        self.assertIn("exceeds 10 MiB", self.run_tool("pack_xhs", success=False))
        self.assertEqual(release.stat().st_size, prior_release_size)

    def test_xhs_file_count_limit(self):
        self.write("dist-xhs/index.html", "<title>测试</title>")
        for number in range(199):
            self.write(f"dist-xhs/sprites/{number}.png", "")
        self.run_tool("pack_xhs")
        release = self.project / "release/test-game-xhs.zip"
        self.assertEqual(len(self.archive_names("xhs")), 200)
        prior_release = release.read_bytes()
        self.write("dist-xhs/sprites/199.png", "")
        self.assertIn("201 files", self.run_tool("pack_xhs", success=False))
        self.assertEqual(release.read_bytes(), prior_release)

    def test_xhs_accepts_packaged_media(self):
        self.write("dist-xhs/index.html", "<title>测试</title>")
        for suffix in ("mp3", "m4a", "aac", "wav", "mp4"):
            self.write(f"dist-xhs/assets/sound.{suffix}", "")
        self.run_tool("pack_xhs")
        self.assertIn("assets/sound.mp3", self.archive_names("xhs"))
        self.write("dist-xhs/assets/sound.ogg", "")
        self.assertIn("Unsupported", self.run_tool("pack_xhs", success=False))

    def test_xhs_rejects_unsupported_paths(self):
        index = self.write("dist-xhs/index.html", "<title>测试</title>")
        for extra in ("nested/index.html", "readme.txt", ".hidden.js", "node_modules/game.js"):
            with self.subTest(extra=extra):
                file = self.write("dist-xhs/" + extra, "extra")
                self.assertIn("Unsupported", self.run_tool("pack_xhs", success=False))
                file.unlink()
                if file.parent.name == "node_modules":
                    file.parent.rmdir()
        (index.parent / "linked.html").symlink_to(index)
        self.assertIn("Unsupported", self.run_tool("pack_xhs", success=False))

    def test_wechat_metadata_and_appid_precedence(self):
        self.write("dist-wechat/game.js", "void 0")
        self.run_tool("package_wechat")
        project = self.project / "dist-wechat/project.config.json"
        game = self.project / "dist-wechat/game.json"
        self.assertEqual(json.loads(game.read_text())["deviceOrientation"], "landscape")
        self.assertEqual(json.loads(project.read_text())["appid"], "wx6ac3f5090a6b99c5")
        self.assertTrue(json.loads(project.read_text())["isGameTourist"])
        self.write("game.config.json", json.dumps(dict(self.config, wechatAppId="wx1111111111111111")))
        self.run_tool("package_wechat")
        self.assertEqual(json.loads(project.read_text())["appid"], "wx1111111111111111")
        self.assertNotIn("isGameTourist", json.loads(project.read_text()))
        self.run_tool("package_wechat", appid="wx2222222222222222")
        self.assertEqual(json.loads(project.read_text())["appid"], "wx2222222222222222")

    def test_wechat_main_and_total_limits(self):
        self.write("dist-wechat/game.js", "void 0")
        large = self.write("dist-wechat/large.png", "")
        with large.open("rb+") as output:
            output.truncate(4 * MIB)
        self.assertIn("main package exceeds", self.run_tool("package_wechat", success=False))
        self.write("dist-wechat/game.json", '{"subPackages":[{"root":"bonus"}]}')
        entry = self.write("dist-wechat/bonus/game.js", "void 0")
        large = large.rename(entry.parent / large.name)
        self.run_tool("package_wechat")
        with large.open("rb+") as output:
            output.truncate(30 * MIB)
        self.assertIn("total package exceeds", self.run_tool("package_wechat", success=False))

    def test_toy_references_and_archive(self):
        self.write("dist-toy/index.html", """
            <script src="//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js"></script>
            <script src="./app.js"></script>
            <a href="#instructions">说明</a>
            <img src="https://example.com/logo.png">
        """)
        self.write("dist-toy/app.js", 'const skin = {url: "./skin.png"};')
        output = self.run_tool("pack_toy")
        self.assertIn("WARNING: index.html: external reference https://example.com/logo.png", output)
        self.assertNotIn("toy-sdk.js", output)
        self.assertEqual(self.archive_names("toy"), ["app.js", "index.html"])

    def test_toy_rejects_root_references_and_large_entry(self):
        index = self.write("dist-toy/index.html", '<script src="/app.js"></script>')
        self.assertIn("relative path", self.run_tool("pack_toy", success=False))
        self.write("dist-toy/index.html", "<title>测试</title>")
        css = self.write("dist-toy/app.css", "body{background:url(/asset.png)}")
        self.assertIn("relative path", self.run_tool("pack_toy", success=False))
        css.unlink()
        script = self.write("dist-toy/app.js", 'location.href = "/other";')
        self.assertIn("relative path", self.run_tool("pack_toy", success=False))
        script.unlink()
        with index.open("rb+") as output:
            output.truncate(MIB + 1)
        self.assertIn("exceeds 1 MiB", self.run_tool("pack_toy", success=False))

    def test_taptap_wraps_all_members(self):
        self.write("dist-taptap/index.html", "<title>测试</title>")
        self.write("dist-taptap/assets/app.js", "void 0")
        self.run_tool("pack_taptap")
        self.assertEqual(self.archive_names("taptap"), ["test-game/assets/app.js", "test-game/index.html"])

    def test_taptap_requires_root_index(self):
        self.write("dist-taptap/nested/index.html", "<title>测试</title>")
        self.assertIn("dist-taptap/index.html", self.run_tool("pack_taptap", success=False))

    def test_core_accepts_internal_modules_and_platform_types(self):
        self.write("src/core/helpers.ts", "export const value = 1;")
        self.write("src/core/text.ts", '["一"]')
        self.write("src/core/game.ts", """
            import type { Platform } from "../platform/types";
            import { value } from "./helpers";
            import copy from "./text.ts?raw";
            export { value } from "./helpers";
            // window.toy and wx describe the boundary.
            export const text = "fetch" + copy;
        """)
        self.run_tool("check_core")

    def test_core_rejects_platform_calls_and_runtime_imports(self):
        self.write("src/core/game.ts", """
            import { platform } from "../platform/types";
            export { web } from "../platform/web";
            const load = () => import("../platform/web")
            wx.vibrateShort(); miniTool.setStorage(); window.toy;
            document.body; localStorage.getItem(""); navigator.language;
            const rendered = `value: ${fetch("relative")}`;
            new XMLHttpRequest();
        """)
        output = self.run_tool("check_core", success=False)
        for name in ("wx", "miniTool", "window.toy", "document", "localStorage", "navigator", "fetch", "XMLHttpRequest"):
            self.assertIn(f"platform API {name}", output)
        self.assertIn("import ../platform/types", output)
        self.assertIn("import ../platform/web", output)

    def test_text_accepts_chinese_array(self):
        self.write("src/core/text.ts", '[{"标题":"戳泡泡","开始":"开始游戏"},"第 1 关"]')
        self.run_tool("check_text")

    def test_text_rejects_english_and_invalid_shape(self):
        self.write("src/core/text.ts", '[{"标题":"Start"}]')
        self.assertIn("ASCII letters", self.run_tool("check_text", success=False))
        self.write("src/core/text.ts", '{"开始":"开始游戏"}')
        self.assertIn("JSON array", self.run_tool("check_text", success=False))
        self.write("src/core/text.ts", '["开始游戏"]')
        self.write("game.config.json", json.dumps(dict(self.config, title="测试 Demo")))
        self.assertIn("title must contain Chinese", self.run_tool("check_text", success=False))

    def test_new_game_overrides_metadata_and_excludes_builds(self):
        self.write("package-lock.json", '{"name":"starter","packages":{"":{"name":"starter"}}}')
        for path in (
            "dist-web/index.html", "release/game.zip", "node_modules/vite/index.js",
            "tools/__pycache__/module.pyc", "artifacts/playtest/run-example/report.json",
        ):
            self.write(path, "excluded")
        destination = self.directory / "new game"
        destination.mkdir()
        self.run_tool("new_game", str(destination), "--slug", "bubble-pop", "--title", "戳泡泡", "--port", "4321")
        config = json.loads((destination / "game.config.json").read_text())
        self.assertEqual(config, dict(self.config, slug="bubble-pop", title="戳泡泡", devPort=4321))
        self.assertEqual(json.loads((destination / "package.json").read_text())["name"], "bubble-pop")
        lock = json.loads((destination / "package-lock.json").read_text())
        self.assertEqual(lock["packages"][""]["name"], "bubble-pop")
        self.assertTrue((destination / "tools/playtest.mjs").is_file())
        for path in ("dist-web", "release", "node_modules", "tools/__pycache__", "artifacts"):
            self.assertFalse((destination / path).exists(), path)

    def test_new_game_preserves_nonempty_destination(self):
        destination = self.directory / "occupied"
        destination.mkdir()
        (destination / "original.txt").write_text("keep", encoding="utf-8")
        output = self.run_tool("new_game", str(destination), "--slug", "bubble-pop", "--title", "戳泡泡", success=False)
        self.assertIn("Destination must be an empty directory or a new path", output)
        self.assertEqual(list(destination.iterdir()), [destination / "original.txt"])
        self.assertEqual((destination / "original.txt").read_text(), "keep")
        invalid = self.directory / "invalid"
        output = self.run_tool("new_game", str(invalid), "--slug", "bubble-pop", "--title", "Demo", success=False)
        self.assertIn("title must contain Chinese", output)
        self.assertFalse(invalid.exists())


if __name__ == "__main__":
    unittest.main()
