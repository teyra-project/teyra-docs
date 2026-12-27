# Lists and scrolling

`std/ui` · Desktop and mobile hosts.

Use `Scroll` when content can exceed the window. Give the scrolling region a bounded layout so it can measure a viewport.

## Follow the end of a feed

`contentAlign={Align.End}` aligns short content to the end. `stickToEnd` lets the viewport follow new messages while the user is at the end.

<<< @/../examples/scroll.te{te}

To open at the latest message, omit `offsetY` and set `stickToEnd={true}`. If the reader scrolls up, new messages stop moving the viewport until the reader returns to the end.

For manual control choose `axis={ScrollAxis.Vertical}` and pass a nonnegative offset in points to `offsetY`. Save `position.offsetY` from `onScroll(position: ScrollPosition)` and pass it back on the next build. Passing zero every time sends the list back to the beginning after a scroll. Leave `offsetY` at `null` for `Horizontal` and `Both`.

**On `main`.** To load pages, set `onEndReached` and an `edgeThreshold` in points. The host calls the handler after a successful paint when the viewport enters the edge region. If a short page leaves the end in view, change `endRevision` after the load succeeds to request another page. Clear the handler when no more data is available. Guard against duplicate requests in your model while a load is in flight.

## Build just the visible part of a gallery

**On `main`.** This grid holds 30,000 cells. Three columns share a width of 360, so two rows of square cells fit in a height of 240. At an offset of 12,000 the first visible row has index 100 and its first item has index 300.

<<< @/../examples/main/virtual-gallery-test.te{te}

`overscan: 1` adds a row before and after the visible range. [`build()`](/en/sdk/api/std/ui/kit/virtual/#item-VirtualGrid.build) built 12 cells. The test counts node factory calls. Image loading costs require a separate measurement.

This example has a fixed order. When sorting or inserting items, return a persistent model ID from `keyAt`. Keep the same `offset` store between frames. For variable-height rows see [`virtualListWithLayout`](/en/sdk/api/std/ui/kit/virtual/#item-virtualListWithLayout).

## Preserve the visible row while loading history

Initially the first row is 60 points tall. Offset 65 shows the second row with an inset of 5. Capture an [`anchor`](/en/sdk/api/std/ui/layout/virtual/#item-VirtualLayout.anchor) before prepending. Two extra rows of height 40 move that same point to offset 145.

<<< @/../examples/row-anchor-test.te{te}

`reconcile` preserves measurements by key. If a row disappeared, `offsetFor` returns an error. Choose a nearby row or use a saved absolute offset.

## Return to the same record after sorting

**On `main`.** Create [`virtualListPositions()`](/en/sdk/api/std/ui/kit/virtual/#item-virtualListPositions) once. Key `50` identifies the list and keys `11`–`15` identify records. The viewport is 80 points tall. The `overscanPoints` argument adds up to 40 points on each side to prepare adjacent rows.

<<< @/../examples/main/ui-lesson-scroll-test.te{te}

The test passes `onScroll` the same kind of `ScrollPosition` the host would send. Offset 45 is 5 points into record `12`. After sorting, two 40-point rows precede it, so the new offset is 85. Key `51` has separate history. If the record disappears, `positions.offset` falls back to the saved absolute offset.

On account change, call [`reset()`](/en/sdk/api/std/ui/kit/virtual/#item-VirtualListPositions.reset) and rebuild the list. Even if the old handler receives offset 60 later, that value stays out of the cleared history.

On `main` [`TimelineViewport`](/en/sdk/api/std/ui/kit/timeline/#item-TimelineViewport) offers two checks. `latest()` tells you whether the latest page is loaded. `followsLatest()` also checks that the reader is near its end. If the reader has scrolled up, let them finish reading and show a button to jump to new messages.
