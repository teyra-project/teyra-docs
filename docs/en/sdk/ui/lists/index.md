# Lists and scrolling

`std/ui` · Desktop and mobile hosts.

Use `Scroll` when content can exceed the window. Give the scrolling region a bounded layout so it can measure a viewport.

## Follow the end of a feed

`contentAlign={Align.End}` aligns short content to the end. `stickToEnd` lets the viewport follow new messages while the user is at the end.

<<< @/../examples/scroll.te{te}

For large collections, watch how many rows are built at once. Give interactive rows stable identities and perform network and file reads in the model.
