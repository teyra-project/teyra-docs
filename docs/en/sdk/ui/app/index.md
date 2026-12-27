# Windows and lifecycle

`std/ui/application` · Desktop, iOS, and Android through their application hosts.

Put the shared app declaration in `src/application.te` and export `application(): UIApplication`. The `view` function produces a `Node` tree. You can use the default window dimensions with [responsive layout](/en/sdk/ui/layout/).

## Register lifecycle handlers

`app.on(UIApplicationEvent.Started, handler)` starts work with the app. Register cancellation on `Terminating`. You can register multiple handlers for one event.

<<< @/../examples/counter.te{te}

The mobile template wires the entry point and system events through its host. Keep the shared declaration in `src/application.te` so the generated host can use it.

## Run on a device

~~~bash
teyra create counter --type ui --platforms macos,ios,android
cd counter
teyra app check . --target ios
teyra app run . --target ios-simulator
teyra app run . --target ios-device --personal-team
teyra app run . --target android
~~~

iOS requires Xcode. Physical devices also require signing and device trust. Use the Android SDK and Gradle setup from the generated template for Android. Pass `--device` to select a connected device or a configured simulator.
