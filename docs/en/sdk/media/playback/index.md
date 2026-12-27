# Playback and transport controls

The in-app player and lock screen should agree on the time. Track the position in milliseconds and publish it with [MediaSessionController](/en/sdk/api/std/system/media_session/#item-mediaSessionController). The [audio queue](/en/sdk/media/audio/) handles sound data.

## Pause and stop

Seek halfway through a 90-second track. A pause preserves the position at 45,000 ms. Stopping resets it to zero. This test uses an in-memory handler and leaves the system player untouched.

<<< @/../examples/playback-test.te{te}

Use `updateMetadata` to change the track and `setRate` for speed. For a live stream, leave `durationMillis: null` and remove `Seek` from the available commands.

## When the system rejects an update

On `main` the `publish` handler receives a proposed snapshot. Calling `snapshot()` inside it still returns the last accepted state. Once the handler returns `Ok`, the controller saves the new position and revision. On failure the old values remain available and `lastError()` provides details.

<<< @/../examples/main/playback-rollback-test.te{te}

For an incoming call, record whether playback was active and invoke `interrupt`. Decide whether to call `resume` when the interruption ends. Check output changes with [applyAudioRouteChange](/en/sdk/api/std/system/media_session/#item-applyAudioRouteChange) to avoid playing through speakers immediately after headphones disconnect.

## Connect system controls

1. Pass the platform publisher to `mediaSessionController`.
2. Create a [mediaRemoteSurface](/en/sdk/api/std/system/media_session/platform/#item-mediaRemoteSurface) with the controller, button adapter and allowed commands.
3. Subscribe to `events()`. For `Next` and `Previous`, choose a track in the application queue. Call `configure` when available actions change.
4. Unregister the buttons with `surface.close()`, then close the controller. On `main` you can retry closing if cleanup fails.

| Platform | Command delivery |
| --- | --- |
| [macOS](/en/sdk/api/std/system/media_session/macos/) and [iOS](/en/sdk/api/std/system/media_session/ios/) | MPRemoteCommandCenter. Create iOS audio session observers on the main thread. |
| [Android](/en/sdk/api/std/system/media_session/android/) | Process MediaSession events with `androidMediaPump`. |
| [Linux](/en/sdk/api/std/system/media_session/linux/) | Service MPRIS on the D-Bus session bus through `linuxMediaPump`. |
| [Windows](/en/sdk/api/std/system/media_session/windows/) | Process SMTC events with `windowsMediaPump`. |

The Android, Linux and Windows adapters return an error when asked for interruption or route observers. Supply a separate source of those events on these platforms. Before release, exercise transport controls on a device with the screen locked.
