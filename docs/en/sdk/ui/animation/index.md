# Animation and transitions

`std/ui`, `std/ui/animation` · Snapshot support depends on the host renderer.

`UiMotion` describes enter, exit, and change effects for one subtree. For a shared element, give both versions the same `SharedElement.tag`. Wrap the changing region in a `SharedTransitionBoundary`. This works for in-page state changes such as expanding a preview.

<<< @/../examples/transitions.te{te}

## Control motion

Use the same tag only for the pair you want to match. The boundary `id` identifies the current state. Use `scope` for independent regions. For custom tuning, use `SharedTransitionStyle`. The `std/ui/animation/math` and `std/ui/animation/composition` modules provide springs and composition.

Test reduced motion, interrupted animations, and repeated transitions on the target host.

## Express button feedback in a style

**On `main`.** Save these two files side by side. In `keyframes.te` define three points in time. The button reaches its smallest size at 100 ms and returns to its starting size at 200 ms.

<<< @/../examples/main/motion/modules/keyframes.te{te}

In `main.te` reference the animation under `&:pressed`. Hover animates the background separately. The `warning` variant and `compact` size change the color and size of the inner `label`.

<<< @/../examples/main/motion/modules/main.te{te}

Run `teyra test main.te`. The test checks the resulting node properties. To see motion, place the same button in an [application view](/en/sdk/ui/app/) and press it. Use the same import to reuse `pulse` in other styles.

## Test motion over time

Pass the total number of passes to [`motionSequence`](/en/sdk/api/std/ui/animation/composition/#item-motionSequence). With two alternating passes the second half brings the value back to its start. Durations are in milliseconds.

<<< @/../examples/motion-time-test.te{te}

[`FramePacer`](/en/sdk/api/std/ui/animation/perf/#item-FramePacer) takes monotonic timestamps in microseconds. The second test simulates a two-interval pause. A single callback covers two steps and increments `coalescedFrames` by one. For an actual measurement, feed host timestamps to `advanceMicros` and inspect `stats()`. `Hz120` sets a target cadence.

## Deliver changes to a renderer

A custom renderer can keep objects across frames with `retainedScene`. Use nonzero owner and element keys. Registration itself queues a `Retained` event. The test drains it first and then changes opacity twice.

<<< @/../examples/scene-queue-test.te{te}

The consumer receives a single value of `0.75`. If a surface is temporarily unavailable, return `Err` from the `consumeChanges` callback to leave the queue available for retry. Use `takeChanges` when ready to own the entire batch and its delivery. Avoid mutating the scene while a callback is reading the changes.

[Scene and manual clock](/en/sdk/api/std/ui/scene/) · [Animated images](/en/sdk/ui/images/)
