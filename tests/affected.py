"""`pytest --affected`: only the tests that a change since the last commit can reach. For work in between: all of them run before a commit."""

import re
import subprocess
from pathlib import Path

TESTS = Path(__file__).parent
PAGE = "src/groovedex/page/"
BROWSER = {"page_browser", "page_script"}  # They read the page.


def reached(changed: list[str], texts: dict[str, str]) -> dict[str, bool] | None:
    """The test files that `changed` reaches, and whether all tests of the file count, or only those that name a file of the page. None: everything. `texts`: the files in tests/, by name."""
    uses = {name: set(re.findall(r"^[ \t]*(?:from|import) (\w+)", text, re.MULTILINE)) & texts.keys() for name, text in texts.items()}

    def users(names: set[str]) -> set[str]:
        while more := {name for name, used in uses.items() if used & names} - names:
            names = names | more
        return names
    # These see the program only as the files that it serves, and with which headers: from ui.py.
    only_page = {name for name in users({"page_browser"}) if set(re.findall(r"^[ \t]*from groovedex\b.*", texts[name], re.MULTILINE)) <= {"from groovedex import ui"}}
    found = {}
    for path in changed:
        name = Path(path).stem
        if path.startswith(PAGE):
            found = dict.fromkeys((name for name, text in texts.items() if ".js" in text), False) | found | dict.fromkeys(users(BROWSER), True)
        elif path.startswith("src/") and path.endswith(".py") and name != "ui":
            found |= dict.fromkeys(texts.keys() - only_page, True)
        elif path.startswith("tests/") and name in texts and name != "conftest":
            found |= dict.fromkeys(users({name}), True)
        else:
            return None
    return {name: whole for name, whole in found.items() if name.startswith("test_")}


def now() -> dict[str, bool] | None:
    def git(*command: str) -> list[str]:
        return subprocess.run(["git", "-C", TESTS.parent, *command], capture_output=True, text=True, check=True).stdout.splitlines()
    return reached(git("diff", "--name-only", "--no-renames", "HEAD") + git("ls-files", "--others", "--exclude-standard", "--full-name", ":/"), {path.stem: path.read_text() for path in TESTS.glob("*.py")})
