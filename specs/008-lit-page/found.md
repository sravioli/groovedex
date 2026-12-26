# Found on the way

What was broken before the page was made with Lit, and stays as it is until 009 (FR-008).

1. **The focus is lost when a task ends while "Stop" has it.** `keepFocus` looks for a button that stands for the old one, and finds
   the hidden "Stop" of the log, which cannot have the focus. It should go on to the page (`#view`), as it does for any other
   button that goes. In `twin`, `page/page.js`.

## Better by itself

1. **The focus stays in "Back cover and booklet" when the pictures come.** The old page made the whole dialog again, and "Close" lost the
   focus. The pictures of this dialog show the ring around "Close" since T020. The same goes for the songs of an album in Discover.
