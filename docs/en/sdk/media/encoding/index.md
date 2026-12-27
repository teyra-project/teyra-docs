# Video frames and FFV1 output

For an existing movie in a UI, start with [video playback](/en/sdk/media/video/). Here the application gets pixels from a generator or decoder, validates frame timing and writes a lossless result.

## Plan a sequence

A time base of `1/30` means one tick lasts 1/30 of a second. At a constant 30 frames per second, frames 0 and 30 start the first and second seconds. [planFfmpegEncoding](/en/sdk/api/std/media/ffmpeg/#item-planFfmpegEncoding) builds a list of timestamps and key frames without native libraries. Planning produces no file.

<<< @/../examples/video-plan-test.te{te}

For a plan, choose even dimensions from 2 to 4,096, a pixel format of `yuv420p`, `yuv444p` or `rgba`, and an output size limit. Planning a constant rate and writing an existing sequence are separate operations.

## Convert between time bases

**On `main`.** [rescaleTimestamp](/en/sdk/api/std/media/ffmpeg/#item-rescaleTimestamp) converts tick counts without intermediate rounding. It truncates the remainder toward zero. The ten-day example exercises an intermediate product that exceeds `i64` even though the result fits.

<<< @/../examples/main/video-timebase-test.te{te}

Each time base numerator and denominator must be between 1 and one billion. The final timestamp must fit `i64`. The presentation clock has a separate seven-day limit on either side of zero. With a long recording, use the start of the current segment as the origin.

## Decode only what you need

With the macOS arm64 FFmpeg decoder package, set positive `FfmpegLimits` for at most 16 MiB of input and 1,048,576 pixels per frame. Provide a regular file path and a writable scratch directory.

| Desired result | Call |
| --- | --- |
| Stream details with a limit on packets read | [inspectVideo](/en/sdk/api/std/media/ffmpeg/#item-inspectVideo) |
| One RGBA8 frame for processing | [decodeFirstFrame](/en/sdk/api/std/media/ffmpeg/#item-decodeFirstFrame) |
| A bounded sequence with cancellation | [decodeFramesCancellable](/en/sdk/api/std/media/ffmpeg/#item-decodeFramesCancellable) |

For cancellable decoding, create `ffmpegCancel()` and give the job owner a copy. Calling `cancel()` updates the shared state. Keep synchronous decoding outside the drawing callback.

## Save lossless RGBA

**On `main` with the separate writer module.** [encodeFramesToNut](/en/sdk/api/std/media/ffmpeg/encode/#item-encodeFramesToNut) writes one FFV1 video track to a NUT container, including alpha. The file contains no audio. The call is synchronous. This example caps the output file at 8 MiB.

<<< @/../examples/main/providers/ffv1.te{te}

Pass a `FfmpegFrameSequence` with common dimensions and time base. [validateDecodedFrameSequence](/en/sdk/api/std/media/ffmpeg/#item-validateDecodedFrameSequence) checks the format and presentation order. Writing imposes additional requirements.

- Each dimension must be between 1 and 4,096 with up to 1,048,576 pixels per frame. Supply exactly `width * height * 4` bytes in RGBA order without row padding.
- Supply 1 to 4,096 frames with up to 64 MiB of pixel data in total. Codec buffers and file output increase the actual memory footprint. A 640 × 480 frame takes 1,228,800 bytes, allowing 54 frames within the pixel budget.
- A decoded sequence may contain equal timestamps. Writing requires strictly increasing, nonnegative PTS values. Intervals can vary.
- The output limit ranges from 1 byte to 64 MiB. A budget failure or cancellation before publication preserves the previous file. On completion the SDK replaces it atomically. A directory sync error after replacement can arrive after the file is visible.

The example calls `flag.close()` even after an error. To offer cancellation, retain a copy of that flag in the job owner and call `cancel()`. The writer checks between frames and before publication. An ongoing native codec call can take longer to finish.

## Connect the writer

The decoder package and the writer module load separately. [ffmpegEncodeMuxBoundary](/en/sdk/api/std/media/ffmpeg/encode/#item-ffmpegEncodeMuxBoundary) reports whether the writer is compatible. `ffmpegEncodeBoundary()` describes the decoder package. To build the writer, use CMake 3.18 or later, a C11 compiler, headers and shared libraries from one FFmpeg 9.0.2 installation with FFV1 and NUT support. The module checks `libavformat` and `libavcodec` 63.1.102 and `libavutil` 61.1.102.

From the Teyra source root on macOS with a matching Homebrew FFmpeg installation, run the following commands.

```sh
cmake -S native/media/ffv1 -B build/ffv1 \
  -DFFMPEG_ROOT="$(brew --prefix ffmpeg)" -DCMAKE_BUILD_TYPE=Release
cmake --build build/ffv1 --config Release
export TEYRA_FFMPEG_ENCODER_LIBRARY="$PWD/build/ffv1/libteyra_ffv1.dylib"
python3 tools/tests/ffv1_gate.py "$(command -v teyra)" "$TEYRA_FFMPEG_ENCODER_LIBRARY"
```

For another installation, supply the absolute prefix containing `include` and `lib`. Point the environment variable at the trusted module you built. The test requires a matching Teyra compiler and SDK, `ffprobe` and `ffmpeg` on PATH. It checks timestamps 0, 2 and 5 at 1/30, compares all pixel channels and exercises a one-pixel-wide frame.

For bridge implementation details, see [feeding frames and draining packets](https://ffmpeg.org/doxygen/trunk/group__lavc__encdec.html) and [writing a container](https://ffmpeg.org/doxygen/trunk/group__lavf__encoding.html).
