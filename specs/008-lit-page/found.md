# Found on the way

What was broken before the page was made with Lit, and stays as it is until 009 (FR-008).

Nothing so far.

## Better by itself

1. **The focus stays in "Back cover and booklet" when the pictures come.** The old page made the whole dialog again, and "Close" lost the
   focus. The pictures of this dialog show the ring around "Close" since T020. The same goes for the songs of an album in Discover.
2. **The focus is no longer lost when a task ends while "Stop" has it.** The old page looked for a button that stands for the one that
   went, and found the hidden "Stop" of the log. It goes on to the page (`#view`) now, as for any other button that goes. Lit keeps
   the buttons that stay, so `keepFocus()` looks for no other one (T022).
