# Voice, silence and codecs

Capture produces chunks of varying size. The Opus encoder in this example needs exactly 20 ms. At 48 kHz that means 960 stereo frames of 4 bytes each. A frame holds one signed 16-bit sample per channel, left then right, in little-endian order (S16LE).

## Discard pending audio when the microphone is muted

A user can mute the microphone while a packet is waiting to be sent. Keep the window stamp with the encoded bytes and validate it immediately before transmission.

<<< @/../examples/pcm-mute-test.te{te}

- `push` takes the generation, first frame position and a complete block. The next block starts at 960 here. If the queue is full, retry with the same position.
- `take` returns `Ok(null)` until a complete window accumulates. The application controls the polling interval.
- `setMuted(true)` silences the queue while keeping time. New samples become silence. Every mute change advances the epoch. The application still owns any array it already received and must discard it itself.
- On a device change pass a newer generation to [`replaceSource`](/en/sdk/api/std/webrtc/pcm/#item-RtcPcmFramer.replaceSource). If the driver provides `PcmCaptureChunk`, [`RtcCapturePcmFramer`](/en/sdk/api/std/webrtc/capture_pcm/) retains the clock quality information.

## Align playback

On macOS [`RtcVoiceCodec`](/en/sdk/api/std/webrtc/voice/) requires Opus and SpeexDSP. Supply two aligned windows to `encode`. The first contains microphone audio. The second contains what the speakers actually played at the corresponding time. If output latency is unknown, use `encodeWithoutAec` or [`RtcVoiceSender.nextCaptureOnly`](/en/sdk/api/std/webrtc/voice_sender/#item-RtcVoiceSender.nextCaptureOnly). Check `accepts` immediately before transmission to catch mute changes after encoding.

At the other end, feed arriving packets into the [playout buffer](/en/sdk/api/std/webrtc/voice_jitter/). Call `next` every 20 ms on a monotonic clock. The result is empty while the buffer primes. Once playout starts, `concealed` marks audio reconstructed for a missing packet. After five consecutive concealed windows a further loss produces an error. Restart with an agreed sequence number and timestamp.

## Connect a telephone channel

**Main branch.** This input is mono audio at 8 kHz. Four PCM bytes become two [G.711](https://www.itu.int/rec/T-REC-G.711/en) codes. The test checks quantization boundaries and a truncated sample.

<<< @/../examples/main/g711-test.te{te}

The conversion is lossy. Decoding `0xd4` gives 24 even though the input was 16. For a different sample rate, [`resamplePcm16`](/en/sdk/api/std/webrtc/transcode/#item-resamplePcm16) uses linear interpolation. Mix stereo down to mono separately. For Opus and video `RtcTranscoder` supports pass-through with matching formats.
