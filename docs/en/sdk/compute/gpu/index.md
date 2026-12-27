# Choosing a GPU and drawing

Start with [`Gpu.probe`](/en/sdk/api/std/gpu/#item-Gpu.probe) to explain the choice to a user. It reports candidates, compatibility and rejection reasons. [`Gpu.open`](/en/sdk/api/std/gpu/#item-Gpu.open) opens the device. Keep probing out of the frame loop.

| Goal | Policy |
| --- | --- |
| Choose automatically using capabilities and measurements | `GpuSelection.Auto` |
| Prefer one backend with fallback | `GpuSelection.Prefer(backend)` |
| Request one backend or get an error | `GpuSelection.Require(backend)` |
| Choose for compatibility without benchmarks | `GpuSelection.Compatibility` |

Set mandatory features in `GpuOptions.requirements` even when specifying an API preference. Once open, inspect `backend()`, `adapterName()`, `features()` and `selectionSource()`. The software `Null` backend is useful in tests. A session that selected it has no hardware acceleration.

## Read the first pixel

This test creates an 8 × 4 offscreen texture, clears it to red and reads 128 RGBA bytes. It explicitly overrides the shared registry for test isolation. Run it separately and leave the platform registry in place in your application.

<<< @/../examples/gpu-clear-test.te{te}

Both texture roles matter. `ColorAttachment` permits drawing and `CopySource` permits readback. `finish` submits the work. Wait with `fence.wait` before reading to avoid `NotReady`. Timeouts use nanoseconds and are capped at 60 seconds. Use `isSignaled` for nonblocking polling.

## Present a frame

1. Create a surface with `gpu.createSurface` and choose settings from `surface.capabilities()`.
2. Keep the result of `surface.configure`. For each frame get the command buffer from `chain.acquire` and the texture from `chain.colorTarget`.
3. Match the pass format to the surface. After `endRenderPass` and `finish` call `chain.present()`. Watch for `suboptimal` and window size changes.
4. Acquire a fresh target after a resize. On `main` closing an unfinished command buffer cancels its frame. Resizing and reconfiguration invalidate the old recording.

## Device support

| Extension | Current limits |
| --- | --- |
| [Metal](/en/sdk/api/std/gpu/metal/) | macOS and iOS. On desktop you can set `TEYRA_METAL_LIBRARY`. [Compute example](/en/sdk/compute/kernels/) |
| [Vulkan](/en/sdk/api/std/gpu/vulkan/) | Desktop systems with a provider library and driver. The portable extension’s `rawDevice`, `rawQueue` and `rawInstance` return `UnsupportedFeature` |
| [Direct3D 12](/en/sdk/api/std/gpu/d3d12/) | Windows. `attach` requires one active device. `resourceHandle` for a portable buffer currently returns `BackendUnavailable` |
| [OpenGL](/en/sdk/api/std/gpu/opengl/) | The provider creates its own context through CGL on macOS. `createBufferPersistent` delegates to regular buffer allocation without persistent mapping |

From the Teyra source tree, `sh native/gpu/build.sh build/gpu-native` builds OpenGL and, when the loader and headers are installed, Vulkan. On macOS set `DYLD_LIBRARY_PATH` to that directory’s absolute path for the test process. On `main` diagnostics distinguish an absent OpenGL library from context creation failure.
