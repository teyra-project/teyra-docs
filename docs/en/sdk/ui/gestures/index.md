# Pointers and gestures

`std/ui`, `std/ui/animation/gesture` · Capabilities depend on the host.

Bind a standard action to `Button.onClick` so mouse, touch, and keyboard can activate it. For custom tracking supply `Button.onPointer: fn(&Event, &Canvas): bool`. On mobile this handler also owns short taps. Keep `onClick` for keyboard and assistive activation.

## Tell a tap from a drag

1. On `PointerDown` save [`UiTouchPan.begin(x, y)`](/en/sdk/api/std/ui/#item-UiTouchPan.begin). Keep the button key stable throughout the gesture.
2. On `PointerMove` pass current coordinates to `drag`. From (0, 0) to (3, 4) the distance is 5, so both deltas are zero. At (8, 4) the pan locks horizontally and returns (8, 0). At (10, 12) the next delta is (2, 0).
3. On `PointerUp` invoke the button action only if `tap(x, y)` returns `true`. On `PointerCancel` clear temporary state without invoking the action.

The threshold is 6 logical points. After the axis locks, returning to the starting point no longer counts as a tap.

## Open actions on a long press

`Column.onLongPress` and a unique `longPressKey` bind a long press to the node under the pointer. The button in this example makes the same action available through keyboard activation.

<<< @/../examples/gesture.te{te}

For drag interactions, `std/ui/animation/gesture` supplies a pan state and phases. Test scroll contention and cancellation on the device.

## Separate swipe recognition and completion

First check the start point against the edge and safe insets. On release, supply path progress and velocity along the axis. At the same distance a quick flick can complete a back gesture, while a fast reversal can cancel it.

<<< @/../examples/transition-gesture-test.te{te}

[`MobileTransitionGesture.sample`](/en/sdk/api/std/ui/animation/gesture/#item-MobileTransitionGesture.sample) handles a stream of measurements. Use the same units for cumulative translation and viewport extent. `Ok(null)` indicates there is no new transition event.

## When writing a custom host

Application code receives normalized UI events. Perform conversion at the platform boundary.

| Adapter | Coordinates | Time | Identifier |
| --- | --- | --- | --- |
| [`androidPointerEvent`](/en/sdk/api/std/mobile_android_ui_input/#item-androidPointerEvent) | Pixels with density in `androidViewport` | Nanoseconds | `activePointerId` |
| [`iosPointerEvent`](/en/sdk/api/std/mobile_ios_ui_input/#item-iosPointerEvent) | Points with scale in `iosViewport` | Seconds | `activeTouchId` |

Keep the returned active ID for the next event. Reset the gesture on cancellation. On Android check [window focus](/en/sdk/api/std/mobile_android_focus/) before dispatch. On iOS the screen reader has [its own focus order](/en/sdk/api/std/mobile_ios_accessibility/#item-focusOrder).
