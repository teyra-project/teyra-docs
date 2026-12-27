# Playback and transport controls

Imagine a 90-second recording. A listener pauses it in the app, seeks with a system control and unplugs the headphones. The player needs to keep the correct position, display it on the system panel and decide whether playback can continue through the speaker.

The examples use synthetic timestamps and in-memory handlers. They require no media file, audio device or open window. The last example connects to the Linux session bus only with the `--serve` flag.

## Choose a source for the position

| What the app plays | Where to read the position | How to finish |
| --- | --- | --- |
| A compressed audio clip up to 8 MiB | Open [`AudioPlayback`](/en/sdk/api/std/media/audio/player/#item-openAudioPlayback) on the UI thread. [`snapshot()`](/en/sdk/api/std/media/audio/player/#item-AudioPlayback.snapshot) returns a `Result<AudioPlaybackSnapshot, string>` | Call `close()` and handle errors even if the clip is still preparing |
| Embedded video on `main` | After [`openVideoFile`](/en/sdk/api/std/media/video/player/#item-openVideoFile), display the player in the UI. [`snapshot()`](/en/sdk/api/std/media/video/player/#item-VideoPlayer.snapshot) returns a `VideoStatus` with the last measured position | Unmounting the player closes it. If it never appeared, call `close()` yourself |
| Decoded frames with your own audio output | [`VideoClock.position`](/en/sdk/api/std/media/video/clock/#item-VideoClock.position) maps monotonic host time to the video timeline | Stop feeding data and close the [audio output](/en/sdk/media/audio/) |

On the built-in players, `positionMillis` and `durationMillis` are `int` values. The [`MediaSessionController`](/en/sdk/api/std/system/media_session/#item-mediaSessionController) takes milliseconds as `i64`. Both video clock timestamps are in microseconds. Widen the type before multiplying, as in `i64(positionMillis) * i64(1000)`.

### Align video with audible audio

Suppose a driver confirms that it presented the sample at 1,250 ms in the recording when the host clock read 8,000,000 µs. The test passes this pair to [`anchorAudio`](/en/sdk/api/std/media/video/clock/#item-VideoClock.anchorAudio).

<<< @/../examples/playback-lesson-sync-test.te{te}

~~~bash
teyra test playback-lesson-sync-test.te --memory-check --jobs 1
~~~

After another 50,000 µs, the frame with timestamp 1,300,000 µs is due. The test gets `Present`, and the position for the panel is 1,300 ms. Seeking to 45,000 ms changes the clock generation. A late audio anchor with the old generation returns `Err` and leaves the new position intact.

A real `AudioPlaybackSnapshot` gives a position without the exact time the device presented it. An anchor needs a source that maps an actual presented sample to host time. The size of a PCM queue alone is insufficient. If a [sequence player](/en/sdk/media/video/) owns the frame queue, seek through that player.

## Publish playback state

Metadata describes the recording. The `MediaSessionBackend` sends snapshots to the system panel. A controller starts in `Stopped`. For a finite recording, provide a positive duration up to and including 86,400,000 ms. Use `null` for an unknown duration. For a stream with no seeking, omit `Seek` from the available commands.

<<< @/../examples/playback-test.te{te}

After `seek(45000)` and `pause()`, the position is 45,000 ms. Calling `stop()` resets it to zero. The controller holds the last accepted snapshot. It does not decode the file or advance the position on a timer. Read updated positions from the player and publish them through [`seek`](/en/sdk/api/std/system/media_session/#item-MediaSessionController.seek). When switching recordings, pass the new metadata and starting position together to [`updateMetadata`](/en/sdk/api/std/system/media_session/#item-MediaSessionController.updateMetadata).

### When the system rejects an update

**On `main`.** The `publish` handler receives the proposed snapshot. While the handler runs, `snapshot()` shows the last accepted state. This example rejects a seek to 2,000 ms.

<<< @/../examples/main/playback-rollback-test.te{te}

The previous position and `revision` survive the failure. Read the reason through `lastError()`. If the decoder has already moved, measure its position again before retrying publication. The rollback covers the session state only.

## Route a command and check its outcome

[`mediaRemoteSurface`](/en/sdk/api/std/system/media_session/platform/#item-mediaRemoteSurface) connects the controller, a button adapter and one to seven distinct commands. The test adapter's `install` returns registration number `1`. We'll deliver system events manually through [`route`](/en/sdk/api/std/system/media_session/platform/#item-MediaRemoteSurface.route). Subscribe before the first event and dispose of the subscription with its scope.

<<< @/../examples/playback-lesson-remote-test.te{te}

~~~bash
teyra test playback-lesson-remote-test.te --memory-check --jobs 1
~~~

An event has two time fields of type `i64`. The `receivedAtMillis` timestamp orders incoming events. The `seekMillis` field gives an absolute position in the recording. All five `route` calls return `Ok`. The array collected through [`events()`](/en/sdk/api/std/system/media_session/platform/#item-MediaRemoteSurface.events) shows which commands the controller accepted.

| Event time | Command | `accepted` | Result |
| ---: | --- | --- | --- |
| 10 | `Seek(45000)` | `true` | The position is halfway through the recording |
| 9 | `Seek(1000)` | `false` | Timestamp 9 is older than the accepted timestamp 10 |
| 11 | `Pause` | `false` | The command is absent from the registration |
| 12 | `Seek(91000)` | `false` | The target is past the 90-second duration |
| 13 | `Next` | `true` | The recording is still called `Walk`. The app chooses the next item |

Check `outcome.accepted` in the handler. On rejection, display the `reason`. On success, apply the command to the playback engine. For `Seek`, take `positionMillis` from `outcome.snapshot`, convert it to `int` and pass it to [`AudioPlayback.seek`](/en/sdk/api/std/media/audio/player/#item-AudioPlayback.seek) or [`VideoPlayer.seek`](/en/sdk/api/std/media/video/player/#item-VideoPlayer.seek). Check the actual position once the seek completes. If the player refuses the operation, correct the system panel using the player's state. After the surface closes, `route` itself returns `Err`.

**Check your version.** Immediately after `Next`, `surface.lastError()` returns `null` on `main`. In `v0.106.0-preview.6` it retains the error from the earlier seek. Use the current command's event to decide what to do in either version.

## When headphones disconnect

[`applyAudioRouteChange`](/en/sdk/api/std/system/media_session/#item-applyAudioRouteChange) compares default output identifiers. This test switches from headphones to the built-in speaker twice, once during playback and once while paused.

<<< @/../examples/playback-lesson-route-test.te{te}

~~~bash
teyra test playback-lesson-route-test.te --memory-check --jobs 1
~~~

Both changes set `defaultOutputChanged` to `true`. Only `Playing` sets `interrupted`. Treat that flag as a signal to the app. Pause the output, remember the previous state and call `session.interrupt(...)`. If the listener chooses to continue, resume the player and call `session.resume()`. On `main`, `Play` and `Toggle` are rejected during an interruption. Leave an already paused player paused.

## Connect MPRIS on Linux

**On `main` with `linuxMediaClose`.** MPRIS lets system panels control a player over the D-Bus session bus. In this example one process owns the temporary name `org.mpris.MediaPlayer2.TeyraLesson`. The session starts paused at 45 seconds. It demonstrates transport commands and publishes state without playing sound.

<<< @/../examples/main/playback-lesson-linux.te{te}

First check the code for the target platform. This works from another host without connecting to the bus.

~~~bash
teyra check playback-lesson-linux.te --target x86_64-unknown-linux6.1-gnu
~~~

Running with no arguments prints a hint. To register the demo player temporarily, run the following command in a Linux user session with a D-Bus session bus.

~~~bash
teyra run playback-lesson-linux.te -- --serve
~~~

1. [`linuxMediaPublisher`](/en/sdk/api/std/system/media_session/linux/#item-linuxMediaPublisher) acquires the bus name. Pass the same name to [`linuxMediaRemoteBackend`](/en/sdk/api/std/system/media_session/linux/#item-linuxMediaRemoteBackend). The first state is published by `session.pause()`.
2. Call [`linuxMediaPump`](/en/sdk/api/std/system/media_session/linux/#item-linuxMediaPump) on the owning thread. A call handles up to 16 messages, including property requests. The return value counts processed messages. After a nonempty batch, the example prints the position in milliseconds. Check `linuxMediaRemoteLastError()` for errors handling individual requests.
3. The MPRIS `Seek` command specifies a **relative offset in microseconds**. At 45,000 ms, an offset of `2000000` produces `seekMillis = 47000`. The absolute `SetPosition` command requires the current track path and a timestamp in microseconds. The adapter ignores an outdated path or a position outside the recording.
4. The example runs 200 iterations with 50 ms waits. After the loop it unregisters the buttons with `surface.close()`, clears the published state with `session.close()` and calls `linuxMediaClose()` from `defer`. This last call releases the process-wide name. Create new adapters when reopening.

The [Linux adapter](/en/sdk/api/std/system/media_session/linux/) supports one active button handler. On `main`, `configure` installs the replacement while the previous registration is still active. On Linux, change the command set by closing the old surface, creating a new one on the same session and subscribing again. If unregistering fails on `main`, you can retry `close()`. Preview 6 lacks `linuxMediaClose`.

## Other platforms

| Platform | How commands arrive |
| --- | --- |
| [macOS](/en/sdk/api/std/system/media_session/macos/) and [iOS](/en/sdk/api/std/system/media_session/ios/) | Through MPRemoteCommandCenter. Create iOS audio session observers on the main thread |
| [Android](/en/sdk/api/std/system/media_session/android/) | Call `androidMediaPump` for MediaSession events |
| [Windows](/en/sdk/api/std/system/media_session/windows/) | Call `windowsMediaPump` for SMTC events |

On Android, Linux and Windows the system control adapters return errors when asked to create interruption or route observers. Connect a separate source for those events. Before release, test pausing with the screen locked, switching outputs and restarting the player after closing it on a real device.
