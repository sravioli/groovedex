"""groovedex: import music folders into a clean beets library, and look after it."""

import os

# numpy starts a thread for each core when it is loaded. They spin for a second without work, in each command and in beets.
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
