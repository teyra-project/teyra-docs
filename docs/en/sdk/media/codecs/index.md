# Codecs and recording

A camera provides pixels. An IVF file needs VP8 packets and timestamps. [Choose an encoder](/en/sdk/api/std/rtc/encoder/#item-rtcEncoderAvailability) and feed its output to the [recorder](/en/sdk/api/std/webrtc/server/recording/#item-RtcVp8Recording). To send the same data over a network, use [RTP packetization](/en/sdk/media/packets/).

## Encode ten VP8 frames

**Main branch.** This example requires 64-bit macOS or Linux on ARM64 or x86-64 and libvpx 1.17.0. The SDK probes the library version and symbols before opening the encoder. If `vp8` is `false`, read `reason` and offer an available format.

<<< @/../examples/main/providers/rtc-video-test.te{te}

Each frame measures 64 × 48. The Y luma plane takes 3,072 bytes. U and V take 768 bytes each. Rows in each plane are tightly packed. For BGRA camera frames, convert to I420 first, accounting for `rowBytes`.

- `frame.timestamp` counts frame intervals. At 30 fps the recording’s 90,000 Hz clock advances 3,000 ticks per frame. For fractional steps calculate from the absolute frame number and round once.
- `append` checks the SSRC, initial keyframe, time progression and budget. This recorder limits frames to 65,536 bytes and the whole file to 16 MiB.
- `record` can fail. Save its result, close the encoder and only then apply `?`. Closing a copy of the same encoder again returns `false`.

In the book sources `pnpm run check:media` writes a temporary IVF file. Install `ffprobe` and `ffmpeg` to verify frame count, time base and sample values. For H.264 and AV1, [`RtcMp4Recording`](/en/sdk/api/std/rtc/mp4_muxer/#item-RtcMp4Recording) packages encoded frames in MP4. These two encoders are currently unavailable in `std/rtc/encoder`.

## Read audio blocks

**Main branch.** This example supplies four mono PCM16 samples. Asking for three samples when only two remain fails. The next read still receives the third and fourth samples.

<<< @/../examples/main/pcm-file-test.te{te}

[`fileRtcPcmSource`](/en/sdk/api/std/rtc/audio_route/#item-fileRtcPcmSource) takes bytes already in memory. The name labels the source. Copies share a cursor. Open two sources for independent readers.

For [`RtcOpusEncoder`](/en/sdk/api/std/rtc/encoder/#item-RtcOpusEncoder.encode) at 48 kHz supply 960 samples per channel per call. That is 1,920 bytes for mono and 3,840 for stereo. The adapter requires Opus. On macOS the voice codec with echo cancellation also needs SpeexDSP.

On Preview 0.106.0-preview.6 use existing encoded frames with the containers. Use main for sequential file reads, dependency checks and encoding.
