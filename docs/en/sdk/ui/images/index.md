# Images

`std/ui/image`, `std/media/image` · Decoders depend on the platform.

Decode photos with `decodePhoto` from `std/media/image`. Set size limits and handle format errors. If you already have uncompressed pixels, create an `ImageView` from tightly packed straight-alpha RGBA8.

<<< @/../examples/rgba.te{te}

## Render an image

Keep the image handle between frames. Render it with `image.custom` and supply an accessible description. Give an image button a text label for its action.

Check `photoDecodingAvailable()` on the target and release handles when evicting images from a cache. Format support depends on the system decoder.
