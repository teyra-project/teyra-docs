# Windows and lifecycle

`std/ui/application` · Desktop, iOS, and Android through their application hosts.

Put the shared app declaration in `src/application.te` and export `application(): UIApplication`. For [responsive layout](/en/sdk/ui/layout/) use `view: fn(): Node` and `currentUiViewport()`. To receive dimensions directly, supply `fn(&WindowSize): Node`. The initial window defaults to 1000 × 700 logical points.

## Register lifecycle handlers

Register `app.on(UIApplicationEvent.Started, handler)` while creating the application. The handler has type `fn(): void` and receives no arguments. Each call to `on` adds a listener. Registering inside `view` risks adding another copy on every rebuild.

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

## Replace the system title bar

For a custom toolbar, request `compactTitleBar: true` and put [CompactTitleBar](/en/sdk/api/std/ui/application/#item-CompactTitleBar) first in the view. This option is available on `main`. To keep the standard frame, leave the flag at `false` and omit the component. The navigator’s `headerShown` option controls the title inside a screen.

<<< @/../examples/main/recipe-window-titlebar.te{te}

A supported window displays `Notes / Today` in its top row. On macOS the leading inset leaves room for native controls. On Windows and Linux the component places the buttons on the right and reserves three consecutive keys. Here they are `100`, `101` and `102`.

Read the [title bar height](/en/sdk/api/std/ui/application/#item-currentTitleBarInset) inside `view`. When the inset is zero, the host kept its regular frame. The example then draws a 40-point toolbar inside the window.

## Respond to focus changes

Switch to another application and back. The indicator switches from `Editing` to `Paused` when the window loses focus. The terminal shows when the window opens, closes and the application exits. See [application events](/en/sdk/api/std/ui/application/#kind-event) for all eight stages.

<<< @/../examples/recipe-window-focus.te{te}

## Check handler order without a window

Handlers added with `on` run in registration order. This test invokes `app.lifecycle` to simulate event delivery to handlers alone. `WindowMounted` arrives between start and shutdown. It adds no log entry because there is no matching handler.

<<< @/../examples/app-events-test.te{te}

## Choose when to save

On desktop `Started` arrives before window creation. The host sends `WindowMounted` when the window first starts. If the window fails to open, this handler never runs.

| Event | What to do |
| --- | --- |
| `Inactive` and `Active` | Pause updates when the window loses focus and resume when it regains focus. These events can repeat. |
| `Background` | Save pending changes on mobile. A desktop window losing focus receives `Inactive`. |
| `WindowClosed` and `Terminating` | Release window resources, then finish application cleanup. |

Save drafts as the user edits to limit data loss if the process ends unexpectedly. Tie each screen’s resources to its [scope](/en/sdk/state/scopes/).

For a custom host, use [`rendererContent()`](/en/sdk/api/std/ui/application/#item-UIApplication.rendererContent) if `view` returns a `UiPositionedView` with bounds and transition hooks. `rendererView()` retains only the `Node` tree. On `main` send system events through [`dispatchLifecycle`](/en/sdk/api/std/ui/application/#item-UIApplication.dispatchLifecycle). It processes system preferences before calling listeners.
