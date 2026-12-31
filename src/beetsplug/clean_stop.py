"""Let Ctrl+C and an error end an import while the loudness is measured, and let a stop by the system be like Ctrl+C.

The replaygain plugin sets its own handler for Ctrl+C, which swallows it: beets then
imports all other albums and never exits, and groovedex waits for it with the import lock.
Its thread also keeps beets alive after an error, such as a full disk.
SIGTERM (systemd, a shutdown) and SIGHUP would kill beets in the middle of a file.

It also lets the plugin measure the songs of an album at the same time: beets does so only with whole albums.
"""

from __future__ import annotations

import contextvars
import copy
import os
import signal
from contextlib import suppress
from multiprocessing.pool import ThreadPool

from beets import plugins, util
from beets.plugins import BeetsPlugin

from beetsplug import replaygain

copy_file = util.copy


def copy_whole(path, dest, replace: bool = False) -> None:
    """beets would leave half of a song in the library when the disk is full."""
    new = not os.path.lexists(util.syspath(dest))
    try:
        copy_file(path, dest, replace)
    except BaseException:
        if new:
            with suppress(OSError):
                os.unlink(util.syspath(dest))
        raise


SYSTEM_STOPS = (signal.SIGTERM, signal.SIGHUP)


class Watcher(replaygain.ExceptionWatcher):
    """Ends with beets."""

    def __init__(self, *args) -> None:
        super().__init__(*args)
        self.daemon = True


def measure_together(backend, songs: ThreadPool) -> None:
    """Measure the songs of an album in this pool, one for all albums: so there are never more ffmpeg than threads."""
    def album_gain(task):
        def analyse(item):
            # The context has the folder of the library, for the path of the song.
            return context.copy().run(backend._analyse_item, item, task.target_level, task.peak_method, count_blocks=True)
        context, found = contextvars.copy_context(), songs.imap(analyse, task.items)
        in_order = copy.copy(backend)
        in_order._analyse_item = lambda *_, **__: next(found)  # beets asks for one song after another.
        return type(backend).compute_album_gain(in_order, task)
    backend.compute_album_gain = album_gain


class CleanStopPlugin(BeetsPlugin):
    def __init__(self) -> None:
        super().__init__()
        util.copy = copy_whole
        self.register_listener("pluginload", self.watch)

    def watch(self) -> None:
        gain = next((plugin for plugin in plugins.find_plugins() if plugin.name == "replaygain"), None)

        def stop(number: int, _) -> None:
            if number != signal.SIGINT:  # systemd and groovedex both send it: once is enough.
                for name in SYSTEM_STOPS:
                    signal.signal(name, signal.SIG_IGN)
            raise KeyboardInterrupt

        for name in SYSTEM_STOPS:
            if signal.getsignal(name) != signal.SIG_IGN:  # nohup
                signal.signal(name, stop)
        if gain is None:
            return
        replaygain.ExceptionWatcher = Watcher
        open_pool = gain.open_pool

        def opened(threads: int) -> None:
            open_pool(threads)
            signal.signal(signal.SIGINT, stop)
            measure_together(gain.backend_instance, ThreadPool(threads))
        gain.open_pool = opened
