# Capture and permissions

A video call needs permission, samples and a presentation target. The [controller](/en/sdk/api/std/webrtc/capture_session/#item-RtcCaptureController) tracks sessions and surfaces. A [platform adapter](/en/sdk/api/std/webrtc/capture_platform/#item-RtcCapturePlatform) connects that state to a device.

## Test a preview without a camera

**Main branch.** This test supplies four bytes from the application. It exercises session control without prompting for access or displaying an image.

<<< @/../examples/main/capture-frames-test.te{te}

1. Check `session.state` after `request`. A denial can also produce `Ok`. Read only from a `Live` session.
2. To pull samples, call [`nextFrame(id, present)`](/en/sdk/api/std/webrtc/capture_platform/#item-RtcCapturePlatform.nextFrame). An empty array from the reader becomes `Ok(null)`. Wait for the next frame-ready signal.
3. When a native callback already delivers the bytes, pass their length and generation to `pushFrame`. The result counts the surfaces affected. With `present = false`, zero is valid even for an accepted frame. Avoid counting a single frame through both paths.
4. Reattach the surface to the new generation after resuming. In the test the late frame is dropped and the next one brings the presentation count to two.

`attachSurface` tracks the surfaces associated with a session. To display pixels, send the bytes to a suitable decoder or platform view. The `presented` counter alone cannot confirm device rendering.

## Choose a backend

| Platform | Host responsibilities |
| --- | --- |
| [macOS and iOS](/en/sdk/api/std/rtc/capture/avfoundation/) | Choose a camera or microphone by `uniqueId` and provide usage descriptions in the app. Read `rtcAvfNextFrame` directly for dimensions, format, row stride and sample sequence. Separate functions capture a display or the app’s own window on macOS. |
| [Android](/en/sdk/api/std/rtc/capture/android/) | Request system consent, deliver the activity result and supply frames through `nextFrame`. On main the projection source ID is the decimal request number, for example `"12"`. Each new session requires [fresh consent](https://developer.android.com/media/grow/media-projection#user-consent). |
| [Linux](/en/sdk/api/std/rtc/capture/pipewire/) | Obtain the node and descriptor from the portal. Register them with `rtcRegisterPipeWireGrant` using the same ID as in `request`. The host reads PipeWire frames. |
| [Windows](/en/sdk/api/std/rtc/capture/windows/) | Register the selected window or display and surface using `rtcRegisterWindowsCaptureGrant`. Match the requested source kind to the selection. The host owns the handles. |

Backend probes report system capability. Check access to a specific device or window separately. For a host-managed camera or microphone on Windows or Linux, supply the permission callback and device operations in `RtcCaptureBackend`.

## End a session

Call `revoke(sourceId)` when access is withdrawn and `deviceLost(id)` if the device disappears. On main revocation closes frame admission immediately. Retry cleanup if the system stop operation fails. Calling `close()` ends all platform sessions.

Preview 0.106.0-preview.6 supports the `pushFrame` metadata path. Use main for device capture with the fixes for memory handling, permissions and late frames.

## Shared controller or single device

A [std/system/capture](/en/sdk/api/std/system/capture/) session can combine up to four sources, one each of camera, microphone, window and screen. Each source needs its own permission check. Code 4 in this test belongs to Teyra’s protocol. Convert your platform status before passing a code.

<<< @/../examples/capture-grants-test.te{te}

Pausing a [CaptureController](/en/sdk/api/std/system/capture/#item-CaptureController.pause) changes logical state and keeps `tracks()` descriptors available. Use [CaptureSession.pause](/en/sdk/api/std/system/capture/sessions/#item-CaptureSession.pause) to pause a device. Call `start()` to resume. After `stop()`, release the handle with `close()`.

On `main` each `poll()` takes up to four samples of the device’s kind. Closing or pausing inside a callback prevents delivery of the next queued sample. RGBA needs exactly `width × height × 4` bytes and accepts up to 8 MiB per frame. Watch `stats().droppedFrames` for skips. A 1920 × 1080 frame fits at 8,294,400 bytes. Downscale 3840 × 2160 before delivery.

Controller picture-in-picture takes a screen or window source. On a single device, `openPip` previews a running camera. Check [adapter support](/en/sdk/api/std/system/capture/platform/#item-capturePlatformReport) before offering the action.
