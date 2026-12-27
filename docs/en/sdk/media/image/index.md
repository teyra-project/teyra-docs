# Photos, pixels and WebP

Consider a 2 MiB JPEG measuring 4,000 × 3,000 pixels. One RGBA8 copy takes 48,000,000 bytes. Copying the input before transforming it doubles this cost before allocating the result. A download limit alone cannot bound pixel memory.

## From file to raster

1. For PNG or JPEG dimensions alone use [inspectPhotoHeader](/en/sdk/api/std/media/photo_header/#item-inspectPhotoHeader). For multiple formats use [inspectImage](/en/sdk/api/std/media/image/#item-inspectImage). A file with corrupt compressed data can pass structural checks.
2. For a gallery request [decodePhotoThumbnail](/en/sdk/api/std/media/image/#item-decodePhotoThumbnail) with a long-edge limit. Check platform and format support first. For uploads [preparePhoto](/en/sdk/api/std/media/image/#item-preparePhoto) keeps regular PNG and JPEG bytes and converts supported HEIC and HEIF files to PNG with orientation applied. Original PNG and JPEG files can still contain metadata.
3. For full resolution give [decodeImage](/en/sdk/api/std/media/image/#item-decodeImage) separate input byte, pixel and decoded byte limits. When finished with the original, use [fromDecodedOwned](/en/sdk/api/std/media/image_transform/#item-fromDecodedOwned) to transfer its buffer into `RgbaImage`. The `fromDecoded` variant makes a copy.

## Scaling with a checkable result

Two opaque pixels, red and blue, take eight RGBA bytes. Doubling the width repeats each pixel twice. In the new array the red channel of the second pixel is at offset 4 and the blue channel of the third at offset 10.

<<< @/../examples/image-nearest-test.te{te}

| Operation | When to choose it |
| --- | --- |
| `resizeNearest` | Enlarge QR, masks or pixel art with crisp edges |
| `resizeBilinear` | Interpolate channels using pixel centers |
| `resizeCover` | Fill a rectangle with a center crop |
| `resizeContain` | Keep the full photo on a canvas with transparent padding |
| `circleCover` | Create a square avatar with a smooth circular edge |

The final three operations are available on `main`. Bilinear scaling blends each 8-bit channel independently. Consider linear light, HDR or the original TIFF bit depth before converting to RGBA8.

### Transparent padding and PNG on main

A 2 × 1 image occupies the middle two rows of a 4 × 4 square. Rows run from top to bottom. Alpha values at offsets 3, 19 and 63 check the first, second and final rows. Lowering the limit from 64 to 63 bytes makes the decoder reject the raster.

<<< @/../examples/main/image-letterbox-test.te{te}

[encodeStoredRgbaPng](/en/sdk/api/std/media/png/#item-encodeStoredRgbaPng) stores blocks without compression. For smaller files use [encodeRgbaPng](/en/sdk/api/std/media/png/#item-encodeRgbaPng) with a budget for the **entire file**, including headers and checksums. The decoder build can require a pinned zlib package.

## Testing WebP animation without a decoder

Three frame end times suffice to test the clock. Here the durations are 80, 120 and 100 ms. Exactly at 80 ms the second frame is selected. Going back 90 ms in loop mode then lands at 290 ms.

<<< @/../examples/webp-timeline-test.te{te}

For a file, start with [inspectWebPContainer](/en/sdk/api/std/media/webp/header/#item-inspectWebPContainer). The animation bit in the header does not guarantee decoder availability. Check [webpAnimationProviderStatus](/en/sdk/api/std/media/webp/#item-webpAnimationProviderStatus). For frequent redraws, call [decodeAnimatedWebP](/en/sdk/api/std/media/webp/#item-decodeAnimatedWebP) once with a total memory budget and use `frameIndex` to pick a composited frame. The `renderWebPPlaybackFrame` helper decodes the sequence on every request.

For still images in scrolling interfaces see [image caching and lifetime](/en/sdk/ui/images/).
