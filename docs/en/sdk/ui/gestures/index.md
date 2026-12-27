# Pointers and gestures

`std/ui`, `std/ui/animation/gesture` · Capabilities depend on the host.

Bind a standard action to `Button.onClick` so mouse, touch, and keyboard can activate it. For custom tracking use `Button.onPointer`, including completion and cancellation. A secondary mouse action needs verification on the target desktop host.

## Open actions on a long press

`Column.onLongPress` and a unique `longPressKey` bind a long press to the node under the pointer. The button in this example makes the same action available through keyboard activation.

<<< @/../examples/gesture.te{te}

For drag interactions, `std/ui/animation/gesture` supplies a pan state and phases. Test scroll contention and cancellation on the device.
