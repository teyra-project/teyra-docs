# Images

`std/ui/image`, `std/media/image` · Decoders depend on the platform.

Decode photos with `decodePhoto` from `std/media/image`. Set size limits and handle format errors. If you already have uncompressed pixels, create an `ImageView` from tightly packed straight-alpha RGBA8.

<<< @/../examples/rgba.te{te}

## Render an image

Keep the image handle between frames. Render it with `image.custom` and supply an accessible description. Give an image button a text label for its action.

Check `photoDecodingAvailable()` on the target and release handles when evicting images from a cache. Format support depends on the system decoder.

## Play every frame in a loop

**Desktop, main.** Suppose the first frame lasts 80 ms and the second lasts 30 ms. Pass the start times and the end of the sequence as `[0, 80, 110]`. Frame two appears at 80 ms and the loop wraps at 110 ms. The example checks both boundaries without a window or wall-clock delay.

<<< @/../examples/main/image-timeline-test.te{te}

Pass the difference between successive timestamps to `advance`. A call to `draw` paints the selected frame into the active `Canvas`. Pause by withholding ticks. Keep the player between draw calls.

| Input on main | Behavior |
| --- | --- |
| `[0, 80]`, loop | The second frame repeats the previous interval. One cycle lasts 160 ms. |
| `[0, 80]`, one shot | The player stops on frame two at 80 ms. |
| `[0, 80, 110]`, one shot | Frame two appears at 80 ms. `isFinished()` becomes true at 110 ms. |
| A single frame | Supply a start and end such as `[0, 250]`. |

Constructing a player transfers the sequence to it. Invalid timing closes the transferred view and its aliases. Close a successful player with `defer`. Preview 0.106.0-preview.6 lacks the extra end time and skips the final frame when looping. Select frames manually with `present(index)` on that release.

## Check upload costs

Use `uploadCount()` to distinguish uploads from repeated draws. Sequences of up to 16 frames totaling at most 4 MiB can keep uploaded frames cached. For a longer sequence, revisiting a frame may require another upload. The limit applies to the cache. The original RGBA8 frames stay in memory until close.

[Player](/en/sdk/api/std/ui/image/animation/) · [Textures](/en/sdk/api/std/ui/image/gpu/) · [UI frame timing](/en/sdk/ui/animation/)
