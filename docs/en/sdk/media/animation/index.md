# SVG, Lottie and Rive

Choose the result your UI needs. An icon usually needs one raster at the right size. A timeline animation needs playback position. An interactive scene also requires a live graphics engine.

| Task | Starting point |
| --- | --- |
| Display an SVG icon | [inspectSvg](/en/sdk/api/std/media/svg/#item-inspectSvg), [renderSvg](/en/sdk/api/std/media/svg/#item-renderSvg) |
| Select a frame by time | [lottiePlayback](/en/sdk/api/std/media/lottie/player/#item-lottiePlayback), [lottieFramePacer](/en/sdk/api/std/media/lottie/player/#item-lottieFramePacer) |
| Diagnose missed updates | [lottieDisplayPacer](/en/sdk/api/std/media/lottie/pacing/#item-lottieDisplayPacer) |
| Read an animated image | [WebP timing](/en/sdk/media/image/) |
| Animate screen navigation | [UI animation](/en/sdk/ui/animation/) |

## Rasterize once

Two pixels of `#336699` yield two sets of `51, 102, 153, 255`. The adapter checks the budget before drawing. Reduce it by one byte and `inspectSvg` returns an error.

<<< @/../examples/svg-pixels-test.te{te}

The adapter accepts self-contained static SVG. Local references such as `#shape` are allowed. External resources and cycles are rejected. The ceilings are 1 MiB of input, 8,192 pixels per side and 64 MiB of RGBA8 output. Set tighter budgets for thumbnails. The ThorVG software canvas runs on the CPU. Reuse the result by content, size and scale or use [svgImageView](/en/sdk/api/std/media/svg/ui/#item-svgImageView).

Running the pixel test requires the pinned ThorVG archive. On Apple Silicon with Preview 6, the deployment target must match the archive. This command uses the tested macOS 26 archive.

```sh
teyra test svg-pixels-test.te --target arm64-apple-macosx26.0.0 --memory-check
```

## Thirty frames per second on a 60 Hz display

To test frame selection you only need the timeline. Two seconds at 30 frames per second give indices 0 through 59. The `outFrameExclusive` boundary lies outside the interval.

<<< @/../examples/lottie-player-test.te{te}

| Microseconds | Frame | Interpretation |
| ---: | ---: | --- |
| 0 | 0 | Draw the first frame. |
| 16,667 | 0 | `duplicate` lets the renderer reuse its raster. |
| 50,000 | 1 | Two refresh intervals passed since the previous tick. One was missed. |

On desktop, read a real timeline with [inspectLottieTimeline](/en/sdk/api/std/media/lottie/player/#item-inspectLottieTimeline) in `main`. For compositions with images, prepare JSON once with [prepareLottieWithAssets](/en/sdk/api/std/media/lottie/#item-prepareLottieWithAssets) and supply the images explicitly. For a new index call [renderLottieFrame](/en/sdk/api/std/media/lottie/#item-renderLottieFrame). Key a cache by frame index, dimensions and composition ID. Recreating a canvas for the same frame usually costs more than checking the index.

### Time units

| Call | Argument |
| --- | --- |
| `display.observe(hostNanos)` | Monotonic timestamp in nanoseconds |
| `frames.tick(playback, timeline, hostMicros)` | Monotonic timestamp in microseconds |
| `playback.advance(timeline, deltaMillis)` | Elapsed milliseconds |
| `playback.advanceRated(…, ratePermille)` | 1,000 for normal speed, 500 for half speed, −1,000 for reverse |
| Rive `scene.advance(seconds)` | Delta in seconds as `f32` |

Divide the absolute timestamp by 1,000 when moving from `observe` to `tick`. If `tick` has already advanced playback, calling `advance` for the same interval doubles the speed. After a jump, use [LottieFramePacer.seek](/en/sdk/api/std/media/lottie/player/#item-LottieFramePacer.seek) to reset the time origin.

## Measure refresh cadence in main

The example starts ten days into a monotonic clock. The second timestamp supplies the first rate. At 120 Hz a normal interval takes about 8.33 ms. The next 25 ms interval spans three refreshes, so the counter records two missed slots.

<<< @/../examples/main/lottie-refresh-test.te{te}

`measuredHzPermille` stores the latest measurement in thousandths of a hertz. `acceptsMeasuredHz(10)` allows a 1% deviation. For session-level diagnostics, read `trace()` including minimum and maximum intervals and total dropped slots. Callback timing alone cannot tell you whether the GPU presented each frame.

| Source in main | Integration |
| --- | --- |
| [iOS](/en/sdk/api/std/media/lottie/pacing/ios/) | Open one [CADisplayLink](https://developer.apple.com/documentation/quartzcore/cadisplaylink/timestamp) at 60 or 120 Hz within panel limits. Collect a new measurement with `drain()`. |
| [Android](/en/sdk/api/std/media/lottie/pacing/android/) | Open one [Choreographer](https://developer.android.com/ndk/reference/group/choreographer) on a thread with a Looper. A `null` result from `drain()` means no fresh sample. |
| [Windows](/en/sdk/api/std/media/lottie/pacing/windows/) | `waitNext()` waits on a timer and reads a [performance counter](https://learn.microsoft.com/en-us/windows/win32/api/profileapi/nf-profileapi-queryperformancecounter). This measures wakeups. The graphics host handles presentation synchronization. |
| [Linux](/en/sdk/api/std/media/lottie/pacing/linux/) | Pass live display and surface addresses to `unsafe openLottieWaylandFrameSource`. After `request()` the host must commit the surface. `wait()` dispatches events until the [Wayland callback](https://wayland.freedesktop.org/docs/html/apa.html#protocol-spec-wl_surface-request-frame). Hidden windows may wait indefinitely. |

Use `pause` and `resume` for visibility changes. Call `close` before destroying the window. A blocking wait on the input thread delays gestures. Test the accounting without a device, then measure presentation on the target screen.

## The Rive boundary

[inspectRive](/en/sdk/api/std/media/rive/#item-inspectRive) reads a version before creating a scene. The ID 129 occupies two bytes. This sample has just one payload byte and cannot serve as a playable animation.

In `main` both the container detector and the header reader look for `RIVE` at offset zero. Following the [runtime header format](https://github.com/rive-app/rive-runtime/blob/main/include/rive/runtime_header.hpp), `fileId` is a `u64`. The header includes the property list terminator and field-index words. In Preview 6 the ID used `int` and the payload offset could still point into that table.

<<< @/../examples/main/rive-header-test.te{te}

Playback requires a compatible host C bridge. In `main` [openRiveRuntime](/en/sdk/api/std/media/rive/#item-openRiveRuntime) requires `unsafe`. Set `TEYRA_RIVE_LIBRARY` to a trusted library path and call [riveProviderStatus](/en/sdk/api/std/media/rive/#item-riveProviderStatus). The probe finds eight names. The host must establish signature, factory and renderer compatibility.

| Operation | Required bridge symbols |
| --- | --- |
| Import and release a file | `rive_file_import`, `rive_file_delete` |
| Count artboards and choose the default | `rive_file_artboard_count`, `rive_file_artboard_default` |
| Create and release a scene | `rive_artboard_scene_default`, `rive_scene_delete` |
| Advance and draw | `rive_scene_advance`, `rive_scene_draw` |

Pass 0 to 60 seconds to `advance` and a valid renderer address from the same bridge to `draw`. Keep the factory alive through `close`. If the bridge supplies `rive_artboard_delete` or `RIVE_artboard_delete`, the SDK releases the artboard after the scene. Otherwise the file owns it. Closing invalidates all handle copies. A test bridge exercises both ownership modes without drawing graphics.
