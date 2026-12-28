# GPU computation

Add three to each byte in `[1, 2, 3, 4]`. Four bytes are faster to process on the CPU. The small size makes it easy to check the entire path by hand, from upload to reading back `[4, 5, 6, 7]`.

## Device and program

This example requires a physical device with Metal support. Portable [`std/gpu`](/en/sdk/std/gpu/) accepts a bundle of shader artifacts. We use the [internal bundle encoder](/en/sdk/std/gpu/internal/shader_bundle/) only to prepare the demonstration bundle. Its format can change. Prepare application bundles at build time.

<<< @/../examples/gpu-metal.te{te}

The code `target: 1` selects Metal and `stage: 3` identifies compute. The `entryPoint` matches the function in the shader source. One group can contain more than four threads, so the condition `i < 4` protects the buffer bounds.

## Shared data

Slot 0 matches in the shader, pipeline layout and binding group. `clone(buffer)` copies the handle. After submission completes, the original buffer sees the shader writes. The CPU needs `MapWrite` and `MapRead`. The shader needs `Storage` with `ReadWrite` access.

The group tracks each resource’s slot and generation. If you close a buffer and allocate another at the same index, the old binding returns `ResourceClosed`.

## Verify it

On macOS, Preview 8 ships the Metal library next to the compiler. To run your program from a different directory, set the library path in your shell.

~~~sh
export TEYRA_METAL_LIBRARY="$(dirname "$(realpath "$(command -v teyra)")")/libteyra_metal.dylib"
~~~

For a source build, run `sh native/gpu/build_metal.sh build/gpu-native --library-only` from the Teyra repository root and set `TEYRA_METAL_LIBRARY` to the absolute path of the resulting library.

From the documentation source directory, `pnpm run check:examples --metal gpu-metal.te` finds the bundled Preview library automatically. It compiles and runs the shader, compares all four bytes and checks for leaked memory.

Inside a loop, reuse the device, pipeline and allocated buffers. Split data into independent blocks and wait only when the CPU needs the result.
