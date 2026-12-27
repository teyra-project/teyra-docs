# Animation and transitions

`std/ui`, `std/ui/animation` · Snapshot support depends on the host renderer.

`UiMotion` describes enter, exit, and change effects for one subtree. For a shared element, give both versions the same `SharedElement.tag`. Wrap the changing region in a `SharedTransitionBoundary`. This works for in-page state changes such as expanding a preview.

<<< @/../examples/transitions.te{te}

## Control motion

The example uses three identifiers with different jobs.

| Property | What happens when the preview expands |
| --- | --- |
| `SharedTransitionBoundary.id` | Changes from `"preview"` to `"detail"`. The host sees two states of the same region. |
| `SharedTransitionBoundary.scope` | Stays the same. Give independent galleries distinct stable strings. |
| `SharedElement.tag` | Stays `"photo-1"`. One photo in each state should carry this tag. |

[`UiMotion`](/en/sdk/std/ui/#item-UiMotion) uses `id` differently. Keep it stable to animate the same node. Supply `enter` and `exit` for appearance and removal. Set `initial={true}` to animate an entrance on the first frame. Change the `revision` string to replay the `change` effect when content changes.

On Preview, `ThemeMotion.reduced` defaults to `false`. On `main` a new theme reads the host preference. Check that the new content is visible and usable right away with animations disabled.

## Draw attention to a count change

**On `main`.** Call `badge` with the current unread count as a string. Going from `"2"` to `"3"` changes `revision`. Rendering `"3"` again keeps the same revision.

<<< @/../examples/main/ui-lesson-motion-test.te{te}

[`sequence`](/en/sdk/std/ui/animation/effects/#item-sequence) plays two linear segments in order. The total duration is 80 + 120 = 200 ms. [`sampleEffect`](/en/sdk/std/ui/animation/effects/#item-sampleEffect) accepts a fraction of that duration from 0 to 1. At 0.2, 40 ms have passed, halfway through the growth. At 0.4 the scale reaches 1.25. The test checks the calculation and node construction. Test repeated changes and the system motion preference in a window.

## Express button feedback in a style

**On `main`.** Save these two files side by side. In `keyframes.te` define three points in time. The button reaches its smallest size at 100 ms and returns to its starting size at 200 ms.

<<< @/../examples/main/motion/modules/keyframes.te{te}

In `main.te` reference the animation under `&:pressed`. Hover animates the background separately. The `warning` variant and `compact` size change the color and size of the inner `label`.

<<< @/../examples/main/motion/modules/main.te{te}

Run `teyra test main.te`. The test checks the resulting node properties. To see motion, place the same button in an [application view](/en/sdk/ui/app/) and press it. Use the same import to reuse `pulse` in other styles.

[`animation`](/en/sdk/std/ui/styles/animation/) defines values at specific points in time. If a sliding panel only needs an offset and duration, store those in [`motion`](/en/sdk/std/ui/motion/). In the example `tween` moves the panel from `-24` to `0` over 180 ms. The midpoint is `-12`.

## Test motion over time

Pass the total number of passes to [`motionSequence`](/en/sdk/std/ui/animation/composition/#item-motionSequence). With two alternating passes the second half brings the value back to its start. Durations are in milliseconds.

<<< @/../examples/motion-time-test.te{te}

[`FramePacer`](/en/sdk/std/ui/animation/perf/#item-FramePacer) takes monotonic timestamps in microseconds. The second test simulates a two-interval pause. A single callback covers two steps and increments `coalescedFrames` by one. For an actual measurement, feed host timestamps to `advanceMicros` and inspect `stats()`. `Hz120` sets a target cadence.

## Deliver changes to a renderer

A custom renderer can keep objects across frames with `retainedScene`. Use nonzero owner and element keys. Registration itself queues a `Retained` event. The test drains it first and then changes opacity twice.

<<< @/../examples/scene-queue-test.te{te}

The consumer receives a single value of `0.75`. If a surface is temporarily unavailable, return `Err` from the `consumeChanges` callback to leave the queue available for retry. Use `takeChanges` when ready to own the entire batch and its delivery. Avoid mutating the scene while a callback is reading the changes.

[Scene and manual clock](/en/sdk/std/ui/scene/) · [Animated images](/en/sdk/ui/images/)
