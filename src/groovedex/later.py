"""Modules that take long to load, and that few commands use."""

from __future__ import annotations

from importlib import import_module


class Later:
    """Stands for a module, and loads it at the first use of anything in it. `set_there`: what is set in it then.
    Not importlib's LazyLoader: before Python 3.11.9, two threads at once could see half a module."""

    __slots__ = ("_name", "_set")  # Nothing can be set here: a test that replaces something must do so in the module itself.

    def __init__(self, name: str, **set_there) -> None:
        self._name, self._set = name, set_there

    def __getattr__(self, attribute: str):
        module = import_module(self._name)
        vars(module).update(self._set)
        return getattr(module, attribute)


# Only the header is read: never refuse a large scan as a "decompression bomb".
Image = Later("PIL.Image", MAX_IMAGE_PIXELS=None)
requests = Later("requests")
acoustid = Later("acoustid")
chromaprint = Later("chromaprint")
tomlkit = Later("tomlkit")
