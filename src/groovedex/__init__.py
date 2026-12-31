"""groovedex: import music folders into a clean beets library, and look after it."""

import gc
import os

# numpy starts a thread for each core when it is loaded. They spin for a second without work, in each command and in beets.
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
# Python looks for waste after each 700 new objects. A library has hundred thousands of them that stay: a search per 10,000 is enough.
gc.set_threshold(10_000)
