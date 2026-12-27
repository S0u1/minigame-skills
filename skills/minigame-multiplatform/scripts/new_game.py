"""Create a project from the bundled mini-game starter."""

import runpy
import sys
from pathlib import Path

if __name__ == "__main__":
    sys.dont_write_bytecode = True
    tools = Path(__file__).resolve().parents[1] / "assets" / "starter" / "tools"
    sys.path.insert(0, str(tools))
    runpy.run_path(str(tools / "new_game.py"), run_name="__main__")
