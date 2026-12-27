# Animation and transitions

`std/ui`, `std/ui/animation` · Snapshot support depends on the host renderer.

`UiMotion` describes enter, exit, and change effects for one subtree. For a shared element, give both versions the same `SharedElement.tag`. Wrap the changing region in a `SharedTransitionBoundary`. This works for in-page state changes such as expanding a preview.

<<< @/../examples/transitions.te{te}

## Control motion

Use the same tag only for the pair you want to match. The boundary `id` identifies the current state. Use `scope` for independent regions. For custom tuning, use `SharedTransitionStyle`. The `std/ui/animation/math` and `std/ui/animation/composition` modules provide springs and composition.

Test reduced motion, interrupted animations, and repeated transitions on the target host.
