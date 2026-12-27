# Video, seeking and playback

A video card usually needs a duration, an aspect ratio and a cover image. Wait until the user chooses to watch the clip before starting the decoder. Use a separate scheduler when your app already has decoded frames and controls their presentation.

## Inspect a file before playback

Save the [test clip](/examples/assets/one-second.mp4) as `examples/assets/one-second.mp4`. It contains one second of silent 16 × 16 H.264 video in 1,694 bytes. This test reads headers, checks dimensions and demonstrates the input size limit.

<<< @/../examples/video-metadata-test.te{te}

[inspectMp4Video](/en/sdk/api/std/media/video/mp4/#item-inspectMp4Video) accepts up to 8 MiB in memory. The file API accepts up to 1 GiB with an 8 MiB metadata budget. It handles local MP4 and QuickTime containers with one H.264 or HEVC track and optional AAC audio. It rejects fragmented containers and external data references. Even a valid container can require a codec the device lacks.

For a list, request [videoThumbnailFile](/en/sdk/api/std/media/video/thumbnail/#item-videoThumbnailFile). The standard JPEG has a maximum long edge of 256 pixels and a 96 KiB limit. The larger variant allows 960 pixels and 512 KiB. Check `videoThumbnailAvailable()` and keep a static fallback for failures.

## Embed a player in a screen

**On `main`.** Check [videoViewAvailable](/en/sdk/api/std/media/video/viewer/#item-videoViewAvailable), call `openVideoFile(&path, false)` once and keep the resulting player in the screen model. Attach that instance to a single [VideoView](/en/sdk/api/std/ui/video/#item-VideoView). The view has no built-in controls.

<<< @/../examples/main/video-view.te{te}

- Call `player.play()` or `player.pause()` from a button handler and handle `Err`. Audio and decoding start after the first accepted visible UI frame.
- Pass a position **in milliseconds** to `player.seek(750)`. Read `player.snapshot()` for progress. Seeking while paused preserves the pause.
- Keep the file unchanged until the session ends. Removing or replacing the mounted view closes the player. Call `player.close()` yourself if the screen disappears before mounting.

Use [presentVideoFile](/en/sdk/api/std/media/video/player/#item-presentVideoFile) or `presentVideo` for a system viewer with built-in controls. The task completes on dismissal.

## Read parts on demand

**On `main`.** [verifiedVideoSource](/en/sdk/api/std/media/video/ranges/#item-verifiedVideoSource) takes the object length, part size, a digest list and a reader. The example uses a single digest fixed in advance for the sample clip. An in-memory reader stands in for the transport.

<<< @/../examples/main/video-range-test.te{te}

In production, obtain the size and per-part SHA-256 digests from a trusted manifest for one immutable version. Recheck access on every fetch, request an exact range of that version and propagate cancellation to the transport. Parts range from 16 KiB to 1 MiB. The last part can be shorter. The cache holds between one part and 8 MiB, with a 4 MiB default. Only one read may run at a time.

For a standalone reader, close the source as shown above. If you pass it to `openVideoSource`, let the player own the source for the whole session. Avoid a deferred close in a function returning a live player.

## Present decoded frames

Both anchors passed to [videoClock](/en/sdk/api/std/media/video/clock/#item-videoClock) use **microseconds**. The first is a media position and the second a monotonic host timestamp. The clock starts paused. A presentation timestamp (PTS) is expressed in ticks of the frame's time base. Three ticks at 30 Hz represent 100 ms.

<<< @/../examples/video-clock-test.te{te}

`Wait` tells you how many microseconds to delay before retrying. `DropLate` means the presentation deadline passed. `DropStale` means the frame belongs to an older generation. Only upload pixels for `Present`. Synchronizing with audio requires an actual sample presentation time. Queue length alone cannot supply that mapping.

### Replay after the end

**On `main`.** Supply host times as `i64`. Convert an `int` to `i64` before multiplying seconds by a million. The player validates timestamps at construction and uses binary search for each selection. Seek through the owner of the queue. Seeking through the clock alone invalidates queued frames.

<<< @/../examples/main/video-seek-test.te{te}

[advanceWith](/en/sdk/api/std/media/video/playback/#item-VideoSequencePlayer.advanceWith) passes a borrowed frame and generation to a callback. Returning `Err` allows another upload attempt without losing the frame. Use `frameAt` for an independent copy. In a desktop window, [tick](/en/sdk/api/std/media/video/window/#item-VideoWindowPlayer.tick) uploads a frame and `draw` paints it on a Canvas. A 30 Hz video on a 60 Hz display naturally leaves some refresh slots unused.

## Capture and prepare a clip

For stills in a custom viewfinder, open [Camera](/en/sdk/api/std/media/camera/#item-Camera.open) in the screen scope and attach [CameraPreview](/en/sdk/api/std/ui/camera/#item-CameraPreview). `capturePhoto` returns a managed selection. Release it after use. Close the camera when leaving the screen. For video use [recordVideoClip](/en/sdk/api/std/media/video/recorder/#item-recordVideoClip) or the circular viewfinder. Recording is limited to one minute.

[trimMp4](/en/sdk/api/std/media/video/trim/#item-trimMp4) takes millisecond bounds and requires a selection of at least 700 ms. Android may move the start forward to a sync frame. Display the exported duration. After [prepareVideoFile](/en/sdk/api/std/media/video/prepare/#item-prepareVideoFile), finish sending the result before calling `cleanup()`. The original owner remains responsible for a passthrough file.

Next, explore [timestamps and FFV1 output](/en/sdk/media/encoding/).
