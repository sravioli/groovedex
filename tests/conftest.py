"""Every test gets folders of its own, and nothing of the person who runs it: no settings, no trash, no desktop, no network."""

import inspect
import os
import socketserver
import tempfile
from pathlib import Path

import affected
import pytest

# Before groovedex is imported: config.CONFIG_PATH is set then, and the trash of Send2Trash.
_session = tempfile.TemporaryDirectory(prefix="groovedex-tests-")
SESSION = Path(_session.name)
os.environ["XDG_CONFIG_HOME"] = str(SESSION / "config")
os.environ["XDG_DATA_HOME"] = str(SESSION / "data")
for name in ("SSH_AUTH_SOCK", "DBUS_SESSION_BUS_ADDRESS", "JOURNAL_STREAM", "INVOCATION_ID", "GITHUB_ACTIONS"):  # The last one gives the help colors.
    os.environ.pop(name, None)
# A request that a test forgot to replace fails at once instead of reaching a service.
for name in ("http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY"):
    os.environ[name] = "http://127.0.0.1:9"
os.environ["no_proxy"] = os.environ["NO_PROXY"] = "127.0.0.1,localhost"

# A service that a test cannot reach is asked as often as ever, but at once: beets waits 31 seconds in all. Here, and in each Python that a test starts.
AT_ONCE = "from urllib3.util.retry import Retry\nRetry.sleep = lambda *_: None\n"
(SESSION / "python").mkdir()
(SESSION / "python/sitecustomize.py").write_text(AT_ONCE)
os.environ["PYTHONPATH"] = os.pathsep.join(filter(None, (str(SESSION / "python"), os.environ.get("PYTHONPATH"))))
exec(AT_ONCE)

# A server sees within so many seconds that it is to stop. Else each one takes half a second to close.
socketserver.BaseServer.serve_forever.__defaults__ = (0.02,)

# Made-up programs of the desktop. Each one writes down how it was called in calls.txt of the test's home folder.
PROGRAMS = SESSION / "bin"
PROGRAMS.mkdir()
for name in ("notify-send", "browser", "xdg-open", "systemctl", "journalctl", "gio", "xdg-user-dir"):
    answer = {
        # As systemd does: the timer is on after `enable`, until `disable`.
        "systemctl": 'case " $* " in *" enable "*) : >"$HOME/timer-on";; *" disable "*) rm -f "$HOME/timer-on";; '
                     '*" is-enabled "*) [ -e "$HOME/timer-on" ];; esac',
    }.get(name, "exit 0")
    (PROGRAMS / name).write_text(f'#!/bin/sh\nprintf "%s\\n" "{name} $*" >>"$HOME/calls.txt"\n{answer}\n')
    (PROGRAMS / name).chmod(0o755)
os.environ["PATH"] = f"{PROGRAMS}{os.pathsep}{os.environ['PATH']}"
os.environ["BROWSER"] = str(PROGRAMS / "browser")


def pytest_addoption(parser):
    parser.addoption("--affected", action="store_true", help="only the tests that a change since the last commit can reach (tests/affected.py)")


def pytest_configure(config):
    config.reached = affected.now() if config.getoption("--affected") else None


def pytest_ignore_collect(collection_path, config):
    return True if config.reached is not None and collection_path.suffix == ".py" and collection_path.stem not in config.reached else None


def pytest_collection_modifyitems(config, items):
    if config.reached is not None:
        items[:] = [item for item in items if config.reached[item.path.stem] or ".js" in inspect.getsource(item.function)]


@pytest.fixture(autouse=True)
def own_folders(tmp_path_factory):
    folder = tmp_path_factory.mktemp("home")
    (folder / "beets").mkdir()
    from groovedex import backup, cli, config, hires, ui
    settings = folder / "config/groovedex/config.toml"
    with pytest.MonkeyPatch.context() as own:  # Not the test's one: `monkeypatch.undo()` would bring the real home back.
        own.setenv("HOME", str(folder))
        own.setenv("XDG_DATA_HOME", str(folder / "data"))
        own.setenv("BEETSDIR", str(folder / "beets"))
        own.setenv("XDG_CONFIG_HOME", str(folder / "config"))  # For the commands that a test starts,
        for module in (config, cli, ui):  # and for the test itself.
            own.setattr(module, "CONFIG_PATH", settings)
        for module in (config, backup, hires):
            own.setattr(module, "NO_HIRES_PATH", settings.with_name("no-hires.txt"))
        yield


@pytest.fixture(autouse=True)
def not_the_port_of_the_page():
    """The person's own page may run on 8765."""
    import http.server
    start = http.server.ThreadingHTTPServer.server_bind

    def server_bind(server):
        assert server.server_address[1] != 8765, "a test must use port 0"
        return start(server)
    with pytest.MonkeyPatch.context() as own:
        own.setattr(http.server.ThreadingHTTPServer, "server_bind", server_bind)
        yield


@pytest.fixture
def calls():
    """How the made-up programs were called."""
    path = Path(os.environ["HOME"], "calls.txt")
    return lambda: path.read_text().splitlines() if path.exists() else []
