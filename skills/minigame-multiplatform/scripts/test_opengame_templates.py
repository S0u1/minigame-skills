from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import opengame_templates as templates


class OpenGameTemplatesTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.repo = Path(directory.name)
        self.source = self.repo / templates.GAMES_DIR
        self.index = self.repo / "index.json"
        self.write_game(
            "zeta",
            title="Block Tower",
            description="Balance each piece",
            genre="casual",
            genreId="puzzle",
            style="pixel",
            orientation="portrait",
            controls="Drag to move",
            tags=["物理"],
            entry="index.html",
            source=None,
            i18n={"zh-CN": {"title": "方块塔", "description": "保持堆叠平衡", "controls": "拖动方块"}},
        )
        (self.source / "zeta/logic.js").touch()
        self.write_game("alpha", title="Stack Dash", genre="puzzle", orientation="landscape", license="MIT")
        self.write_game("beta", title="Paper Garden", genre="simulation", orientation="portrait")

    def write_game(self, game_id, **data):
        directory = self.source / game_id
        directory.mkdir(parents=True)
        (directory / "game.json").write_text(json.dumps({"id": game_id, **data}), encoding="utf-8")

    def test_index_orders_records_and_preserves_metadata(self):
        self.assertEqual(templates.build_index(self.source, self.index), 3)
        alpha, beta, zeta = json.loads(self.index.read_text(encoding="utf-8"))
        self.assertEqual([row["id"] for row in (alpha, beta, zeta)], ["alpha", "beta", "zeta"])
        for field in ("description", "zh_title", "zh_description", "style", "controls", "tags", "entry"):
            self.assertIsNone(alpha[field])
        self.assertFalse(alpha["has_logic"])
        self.assertTrue(alpha["license_field"])
        self.assertFalse(beta["license_field"])
        self.assertTrue(zeta["has_logic"])
        self.assertTrue(zeta["license_field"])
        self.assertEqual(zeta["entry"], "index.html")
        self.assertEqual((zeta["genre"], zeta["genre_id"]), ("casual", "puzzle"))
        self.assertEqual(zeta["zh_description"], "保持堆叠平衡")

    def test_search_matches_keywords_and_combines_filters(self):
        templates.build_index(self.source, self.index)
        for query in ("TOWER", "方块塔", "each piece", "堆叠", "DRAG", "拖动", "物理", "平衡 物理"):
            with self.subTest(query=query):
                rows = templates.search(self.index, "puzzle", "portrait", query)
                self.assertEqual([row["id"] for row in rows], ["zeta"])
        self.assertEqual(list(templates.search(self.index, "puzzle", "landscape", "堆叠")), [])
        self.assertEqual(list(templates.search(self.index, "simulation", "portrait", "堆叠")), [])
        self.assertEqual([row["id"] for row in templates.search(self.index, "casual")], ["zeta"])

    def test_search_cli_prints_chinese_controls_and_template_path(self):
        templates.build_index(self.source, self.index)
        output = StringIO()
        with patch.object(templates, "INDEX_PATH", self.index), redirect_stdout(output):
            templates.main(["search", "--q", "叠", "--dir", str(self.repo)])
        self.assertEqual(
            output.getvalue().splitlines(),
            [f"zeta\t方块塔\tpuzzle\tportrait\t拖动方块\t{self.source.resolve() / 'zeta'}"],
        )


if __name__ == "__main__":
    unittest.main()
