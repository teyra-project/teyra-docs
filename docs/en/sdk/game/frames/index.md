# Game loop and input

Input arrives as events, simulation advances in steps, and the window presents finished frames. Separating the three lets an object move at the same speed even if the display drops a frame.

## Time left for the next frame

[`FrameTimer`](/en/sdk/api/std/game/render/#item-FrameTimer.tick) accepts monotonic timestamps in nanoseconds. At 50 Hz each frame has a 20 ms budget. The first `tick` has zero delta. If processing took 8 ms, 12 ms remain. `delayNanos` calculates the duration. Your loop controls the wait.

<<< @/../examples/main/game-time-test.te{te}

This test covers a fix on `main`. In Preview 6 the counter stayed at one after the first frame. On `main` the returned frame index starts at zero and `frameIndex()` reports the next index. The `behind` flag requires a gap of strictly more than two target periods.

For fixed-step physics, accumulate time, simulate in 20 ms steps and carry the remainder forward. Cap the steps per frame so that a long debugger pause cannot starve input.

## A key and an event

1. Open [`Input`](/en/sdk/api/std/game/input/) with the SDL events subsystem active. Call `pump` once per frame. The resulting count includes older pending events.
2. Read `next` until `Ok(null)`. Use events for one-off actions such as confirming a choice. Even when the queue fills, earlier events remain readable.
3. For continuous movement, check `keyDown`. Pass pointer coordinates to `screenToWorld` on the camera that presented the scene.

## A hidden window and coordinates

[`Camera2D`](/en/sdk/api/std/game/render/#item-Camera2D.make) subtracts the visible origin and applies zoom. A world point (40, 25) at offset (10, 5) and zoom 2 lands at (60, 40) on screen. Zoom ranges from 0.05 to 32.

<<< @/../examples/providers/game-frame-test.te{te}

This test requires SDL 3. The book runs it with the `dummy` video driver and software rendering. `Renderer.drawRect` fills the rectangle. [`Sdl3Canvas.drawRect`](/en/sdk/api/std/game/sdl3/#item-Sdl3Canvas.drawRect) outlines it.
