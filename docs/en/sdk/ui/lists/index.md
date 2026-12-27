# Lists and scrolling

`std/ui` · Desktop and mobile hosts.

Use `Scroll` when content can exceed the window. Give the scrolling region a bounded layout so it can measure a viewport.

## Follow the end of a feed

`contentAlign={Align.End}` aligns short content to the end. `stickToEnd` lets the viewport follow new messages while the user is at the end.

<<< @/../examples/scroll.te{te}

For large collections, watch how many rows are built at once. Give interactive rows stable identities and perform network and file reads in the model.

## Build just the visible part of a gallery

**On `main`.** This grid holds 30,000 cells. Three columns share a width of 360, so two rows of square cells fit in a height of 240. At an offset of 12,000 the first visible row has index 100 and its first item has index 300.

<<< @/../examples/main/virtual-gallery-test.te{te}

`overscan: 1` adds a row before and after the visible range. [`build()`](/en/sdk/api/std/ui/kit/virtual/#item-VirtualGrid.build) built 12 cells. The test counts node factory calls. Image loading costs require a separate measurement.

This example has a fixed order. When sorting or inserting items, return a persistent model ID from `keyAt`. Keep the same `offset` store between frames. For variable-height rows see [`virtualListWithLayout`](/en/sdk/api/std/ui/kit/virtual/#item-virtualListWithLayout).

## Preserve the visible row while loading history

Initially the first row is 60 points tall. Offset 65 shows the second row with an inset of 5. Capture an [`anchor`](/en/sdk/api/std/ui/layout/virtual/#item-VirtualLayout.anchor) before prepending. Two extra rows of height 40 move that same point to offset 145.

<<< @/../examples/row-anchor-test.te{te}

`reconcile` preserves measurements by key. If a row disappeared, `offsetFor` returns an error. Choose a nearby row or use a saved absolute offset.

On `main` [`TimelineViewport`](/en/sdk/api/std/ui/kit/timeline/#item-TimelineViewport) offers two checks. `latest()` tells you whether the latest page is loaded. `followsLatest()` also checks that the reader is near its end. If the reader has scrolled up, let them finish reading and show a button to jump to new messages.
