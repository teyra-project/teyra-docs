# GPU computation

Add three to each byte in `[1, 2, 3, 4]`. Four bytes are faster to process on the CPU. The small size makes it easy to check the entire path by hand, from upload to reading back `[4, 5, 6, 7]`.

## Device and program

This example targets `main` and a physical Metal device. Portable [`std/gpu`](/en/sdk/api/std/gpu/) accepts a bundle of shader artifacts. We use the [internal bundle encoder](/en/sdk/api/std/gpu/internal/shader_bundle/) only to prepare the demonstration bundle. Its format can change. Prepare application bundles at build time.

<<< @/../examples/gpu-metal.te{te}

The code `target: 1` selects Metal and `stage: 3` identifies compute. The `entryPoint` matches the function in the shader source. One group can contain more than four threads, so the condition `i < 4` protects the buffer bounds.

## Shared data

Slot 0 matches in the shader, pipeline layout and binding group. `clone(buffer)` copies the handle. After submission completes, the original buffer sees the shader writes. The CPU needs `MapWrite` and `MapRead`. The shader needs `Storage` with `ReadWrite` access.

On `main` the group tracks each resource’s slot and generation. If you close a buffer and allocate another at the same index, the old binding returns `ResourceClosed`. This also removes a reference cycle between the device and group that could leave allocations alive after shutdown in Preview 6.

## Verify it

In the Teyra source tree on macOS run `sh native/gpu/build_metal.sh build/gpu-native --library-only`. Set `TEYRA_METAL_LIBRARY` to the absolute path of the resulting `libteyra_metal.dylib`. From the documentation directory run `pnpm run check:examples --metal gpu-metal.te`. This mode compiles the shader, runs it, compares all four bytes and checks for leaked memory.

Inside a loop, reuse the device, pipeline and allocated buffers. Split data into independent blocks and wait only when the CPU needs the result.
