# Audio files and playback queues

A play button needs a player. A waveform needs samples. Mixing synthesized audio in real time needs a device queue. Choose the API by the result you need.

| Task | Open | Release |
| --- | --- | --- |
| Play a voice message | [openAudioPlayback](/en/sdk/api/std/media/audio/player/#item-openAudioPlayback) on the UI thread | Call `close` even in `Preparing` |
| Show an M4A duration | [inspectM4a](/en/sdk/api/std/media/audio/m4a/#item-inspectM4a) | No manual cleanup |
| Record a microphone | [startAudioRecording](/en/sdk/api/std/media/audio/recorder/#item-startAudioRecording) after consent | Call `finish` or `cancel` once |
| Play your own PCM | [openAudioOutput](/en/sdk/api/std/media/audio/output/#item-openAudioOutput) with an SDL driver | Close the stream and any device snapshot |

## Check the budget before decoding

The WAV header below declares mono, 8 bits, 8 kHz and 8,000 data bytes. Unsigned PCM uses 128 for silence. In memory [decodeWav](/en/sdk/api/std/media/audio/wav/#item-decodeWav) stores each sample as `f32`. This second needs 32,000 bytes plus overhead. Shrink the sample budget by one byte and header inspection rejects the input before decoding.

<<< @/../examples/audio-wav-test.te{te}

For a user file, replace the array construction with a size-limited read. Both `inspectWav` and `decodeWav` use the same limits. Bound the input bytes, frame count and output sample bytes independently. A stereo frame contains two samples.

## Switching devices during playback

Think of a queue in units of time. Ten milliseconds at 48 kHz take 480 frames. The same interval takes 441 frames after switching to 44.1 kHz.

::: info On main
The example checks that a closed session ignores a late notification. This fix and the SDL adapter corrections landed after Preview 6.
:::

<<< @/../examples/main/audio-route-test.te{te}

[AudioSession](/en/sdk/api/std/media/audio/session/#item-audioSession) holds queue policy. When the format changes, stop the old output and open a matching stream before calling `reconfigure`. Inspect `event.action` for each sample. A temporary lack of data appears in the event while `pendingAction` retains lasting route changes.

| Where the queue size goes | Bytes per stereo frame | Half the example queue |
| --- | ---: | ---: |
| `AudioSession.observeQueue`, 32-bit samples | 8 | 1,920 |
| [AudioSessionRunner.observeQueue](/en/sdk/api/std/media/audio/adapter/#item-AudioSessionRunner.observeQueue), S16LE | 4 | 960 |

Basic SDL output opens paused. Call `queuePcm` and then `resume`. The higher-level `AudioSessionRunner.playPcm` starts output itself and requires a recording device too. For SDK builds using the pinned SDL 3.4.16 archive, check the target and local native dependency cache. Synchronous `capturePcm` blocks the caller during capture. Keep it off the rendering thread.

## Recording and trimming

On iOS and Android request microphone permission before recording. The timer excludes pauses. Cancel unfinished recordings when leaving the page or moving to the background. A successful `finish` returns a self-contained M4A of up to 8 MiB. Pass start and end in milliseconds to [trimM4a](/en/sdk/api/std/media/audio/trim/#item-trimM4a). Export can move the cut points to audio packet boundaries. Display the duration returned in the result.

For live audio over a network, continue with [frames, silence and encoding](/en/sdk/media/voice/).
