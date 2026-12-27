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

## Check handler order without a window

Handlers added with `on` run in registration order. This test invokes `app.lifecycle` to simulate event delivery to handlers alone. `WindowMounted` arrives between start and shutdown. It adds no log entry because there is no matching handler.

<<< @/../examples/app-events-test.te{te}

During a regular run the host delivers events. Use `Started` for initialization, `Background` to save state and `Active` to resume work. Release screen resources when their [scope](/en/sdk/state/scopes/) ends. If draft writes wait until `Terminating`, recent edits may go unsaved.

On main, `UIApplication.dispatchLifecycle` also updates system preferences before calling handlers. This is useful for custom hosts.
