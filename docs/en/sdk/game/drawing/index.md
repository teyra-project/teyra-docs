# Cameras and render targets

For flat sprites and pointer coordinates start with [`Renderer`](/en/sdk/game/frames/). To display a 3D preview inside an editor, [`std/game/raylib`](/en/sdk/api/std/game/raylib/) can render the scene to a separate texture.

## Preview an object

Create a window and one `RaylibRenderTarget` belonging to it. Reuse the target across frames. The perspective camera has a 45-degree field of view. Raising the unit cube by half its height places the bottom face on the grid.

<<< @/../examples/game-pass.te{te}

Frames, targets and cameras have nested lifetimes. End the camera, finish drawing into the target, then draw the result in the window. `drawTarget` already corrects vertical orientation. Reading from the active render target returns an error.

## Failure halfway through a frame

Any `?` can exit the function early. The `defer` block checks which modes are still active. After a successful frame all three checks are false. Close the target itself outside a frame before closing the window.

On a machine with a display and raylib, run `pnpm run check:examples --display game-pass.te` from the documentation directory. The test draws to a hidden window, closes the target and calls the same function again. The second call should fail after the frame starts. The test checks that all three modes have ended.
