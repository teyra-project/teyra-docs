# Clipboard and sharing

`std/system/share/platform` · Capability depends on the system host.

`nativeClipboard()` provides the platform port for an explicit action. Write text on button activation and show the error if the system request fails.

<<< @/../examples/clipboard.te{te}

## Send data to the system share menu

Use `nativeShareTargets` and `nativeShareHandoff` to share through system applications. Construct a `SharePayload` of the appropriate kind. Handle cancellation and availability for that payload type on the target.
