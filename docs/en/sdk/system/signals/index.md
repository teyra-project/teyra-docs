# Appearance, orientation and battery

System preferences and sensors can change independently of the UI. Keep the latest accepted snapshot close to its consumer. Read the initial state on entry, update the parts that depend on it and unsubscribe on exit.

## Appearance and accessibility

[openAppearanceMonitor](/en/sdk/api/std/system/appearance/#item-openAppearanceMonitor) reads preferences when it opens. Here the source changes the theme while keeping the reduced motion preference. Passing `null` disables the automatic event feed, so the test calls `refresh` explicitly.

<<< @/../examples/appearance-preferences-test.te{te}

With a subscription attached, each system event signals the monitor to reread the source. `monitor.current()` returns the last valid snapshot. Check `monitor.lastError()` if an update is missing. Apply the theme to [components](/en/sdk/ui/theme/) and honor `reduceMotion` when choosing [transitions](/en/sdk/ui/animation/). An unrecognized theme name produces `Unknown`.

## Local orientation on main

A full-screen video preview can temporarily prefer landscape layout. [scopedOrientation](/en/sdk/api/std/system/screen_orientation/) tracks the measured `derived` orientation separately from the `effective` result. Unlocking immediately restores the latest measurement.

<<< @/../examples/main/system-orientation-test.te{te}

`setLock` changes a local calculation rule. Feed real [motion readings](/en/sdk/system/sensors/) into `updateFromDeviceMotion` to update it. Locking the OS window requires host support.

## Reading battery and network state

On `main`, the `watch` methods for [battery](/en/sdk/api/std/system/battery/), [network](/en/sdk/api/std/system/network/) and [device](/en/sdk/api/std/system/device/) register a listener. Call `refresh` to supply new readings on system events or at an appropriate interval. Read once on entry to populate the initial state.

<<< @/../examples/main/system-battery-test.te{te}

Charge is a fraction from 0 to 1. A desktop computer may report `null`. The example skips the warning when the reading is unknown. Two identical readings produce one event. Calling `cancel` unlinks the callback and allows its captures to be released after the current dispatch.

| Question | Source |
| --- | --- |
| What changed on the system? | [Lifecycle observer](/en/sdk/api/std/system/lifecycle/) with the current OS port |
| Should background computation wait? | [Thermal state and low-power mode](/en/sdk/api/std/system/power/events/) where available |
| Is a particular TCP endpoint reachable? | [Bounded TCP probe](/en/sdk/api/std/system/network/#item-tcpReachabilityAdapter) on desktop |
| Is a network interface up? | [Network state](/en/sdk/api/std/system/network/#item-nativeNetworkAdapter) |

An active interface cannot guarantee a response from a server. Handle timeouts and errors in the [request itself](/en/sdk/network/fetch/) even after a successful probe.
