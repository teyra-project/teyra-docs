# App and extension hosts

A host connects running code to the process lifecycle. In an application with a widget, three concerns are worth separating. The app and its widget have independent lifetimes, permissions depend on the app phase, and message delivery may require retries.

## Isolate an extension failure

The [scope registry](/en/sdk/api/std/system/host/#item-hostScopeRegistry) tracks instances by name. Here the main process is active when the widget fails to load its snapshot. `withHostScope` closes the widget scope and returns the callback error. That frees the name for an immediate retry.

<<< @/../examples/host-scope-test.te{te}

For a deferred reply, save both `name()` and `generation()`. After a restart the same name belongs to a new generation. Compare both values with the current instance before applying the reply. `activeCount()` includes every unclosed scope, even a suspended one.

## Tie permission requests to the app phase

The [mobile host](/en/sdk/api/std/system/host/mobile/#item-sdkHost) requires an `Active` phase for a permission prompt. Keep the token until the OS responds. The adapter uses the request ID for cancellation, while the token associates the reply with a particular attempt. In this `main` test, termination cancels request 17.

<<< @/../examples/main/host-termination-test.te{te}

| Event | Host response |
| --- | --- |
| `Start` | Start resources registered in the `Starting` phase. |
| `Deactivate` | Cancel pending permission requests. Resources can keep running. |
| `Background` | Suspend active resources. |
| `Activate` | Resume suspended resources and start newly registered ones. |
| `Terminate` | Release remaining resources. A second termination leaves callbacks untouched. |

Inspect `failures` on the result of `dispatch`. If one resource failed to start, its siblings might still be running. Use `unregister(id)` to retire a single resource. See [permissions and subscriptions](/en/sdk/system/signals/).

## Defer a delivery

The [receiver queue](/en/sdk/api/std/system/host/runtime/#item-hostReceiverDispatcher) remembers IDs until their records are removed. Here the server is offline on the first attempt. Passing `1` to the constructor allows one retry, due after a second.

<<< @/../examples/host-receiver-test.te{te}

After success the ID is reusable. Persist acknowledgements on the receiving side to avoid processing duplicates after a restart. Read `deadLetters()` for exhausted deliveries before calling `close()`, which clears the queue.

## Prepare a package

1. Validate the [manifest](/en/sdk/api/std/system/host/#item-validateHostManifest). It describes roles, extensions, file types and URL schemes.
2. Inspect the result of [hostBundlePlan](/en/sdk/api/std/system/host/runtime/#item-hostBundlePlan). It checks entitlements for the selected mode. Call [validateHostSigning](/en/sdk/api/std/system/host/runtime/#item-validateHostSigning) separately to validate the signing parameters.
3. Select a [builder](/en/sdk/api/std/system/host/runtime/native/#item-hostNativeBuildBundle). Inspect `format` and `signed` in the receipt. Windows produces an MSIX layout, Linux an AppDir, iOS an IPA layout and Android an APK build descriptor. A plan and staged files still need packaging for distribution.

To launch an existing project, start with the [CLI commands](/en/book/cli/).
