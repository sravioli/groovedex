"""Which tests a change reaches."""

from affected import TESTS, reached

TEXTS = {path.stem: path.read_text() for path in TESTS.glob("*.py")}
FILES = {name for name in TEXTS if name.startswith("test_")}
BROWSER = {"test_around", "test_dialogs", "test_everyone", "test_lit", "test_player", "test_redraw"}


def test_what_a_change_reaches():
    page = reached(["src/groovedex/page/page.css"], TEXTS)
    assert {name for name, whole in page.items() if whole} == BROWSER | {"test_accessibility", "test_page", "test_query"}
    assert {"test_cli", "test_groovedex"} <= page.keys() and "test_phone" not in page  # Some of their tests read the page.
    assert reached(["src/groovedex/phone.py"], TEXTS).keys() == FILES - BROWSER
    assert reached(["src/groovedex/phone.py", "src/groovedex/page/page.js"], TEXTS) == dict.fromkeys(FILES, True)
    assert reached(["tests/test_phone.py"], TEXTS) == {"test_phone": True} and reached([], TEXTS) == {}
    assert {"test_cli", "test_same", "test_page"} <= reached(["tests/test_groovedex.py"], TEXTS).keys()  # They use its helpers.
    for path in ("src/groovedex/ui.py", "tests/conftest.py", "pyproject.toml", "uv.lock", "docs/commands.md", "src/groovedex/new.sh", "tests/gone.py"):
        assert reached(["tests/test_phone.py", path], TEXTS) is None, path
