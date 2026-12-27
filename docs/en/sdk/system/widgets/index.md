# Widgets and intents

Consider a clock on the home screen and a build widget that opens a specific build on tap. An app and its widgets can have different lifetimes. The SDK uses two independent counters to coordinate them.

| Field | What it protects |
| --- | --- |
| Snapshot `revision` | Late data cannot overwrite a more recent update. |
| Intent `appGeneration` | A tap from an old session cannot run a command in the current one. |

## Update a clock

On `main` the initial launch below exceeds a 256-byte budget. One hundred `日` characters take 300 UTF-8 bytes. The session remains `Unloaded`, so it can launch again with no shared state. The clock then accepts a new revision exactly once.

<<< @/../examples/main/widget-retry-test.te{te}

[ExtensionProcess](/en/sdk/api/std/system/extensions/#item-extensionProcess) keeps local state. Actions advance the revision too, so derive the next revision from the latest `state()`. Save the result of `widgetTimelineJson` for the host. It contains the widget ID, time, revision and row values. Specify action handlers and accessibility labels separately in the widget definition.

## Deliver a tap

The `deliver` function stands in for the OS here. It returns a nonzero token on success. The test checks the same request against two active generations. Only the matching request reaches the queue.

<<< @/../examples/widget-intent-test.te{te}

A successful `Result` can carry `Rejected`. Inspect `outcome` first. On `ColdStart` wait for the application to be ready. `consume` removes the routes it returns, so pass them to the handler immediately. Submitting a request again in the same generation can enqueue another route. Keep an idempotency key for operations such as purchases.

## Connect a system widget

| Task | API and host responsibilities |
| --- | --- |
| Prepare a package | [nativeWidgetTarget](/en/sdk/api/std/system/extensions/platform/#item-nativeWidgetTarget) generates a target descriptor. The host handles installation, signing and launch. |
| Share data | [appGroupStore](/en/sdk/api/std/system/extensions/host/#item-appGroupStore) models data exchange in memory. For an installed application use `nativeAppGroupWrite` and `nativeAppGroupRead`. |
| Refresh an Apple widget | [nativeWidgetReload](/en/sdk/api/std/system/extensions/platform/#item-nativeWidgetReload) posts a Darwin notification. An extension handler must request the refresh. |
| Generate Android rows | [remoteViewsDocument](/en/sdk/api/std/system/extensions/host/#item-remoteViewsDocument) builds XML with text rows. Connect the application provider for publication. |

`close()` ends the local session. Create a fresh instance for a new session. Check [host capabilities](/en/sdk/api/std/system/extensions/host/#item-extensionHostSupport) before choosing a packaging path.
