# Mobile app updates

On `main`, [`std/update`](/en/sdk/api/std/update/) can deliver a new program for an embedded interpreter. The installed application sets policy, stores verification keys, grants capabilities and builds the native controls. Preview 6 does not include this API.

## What a button should carry

Suppose the library screen changes before a tap on its Refresh button reaches the event queue. The button ID alone is ambiguous. [`mobileAppNode`](/en/sdk/api/std/ui/app_update/#item-mobileAppNode) passes both the screen revision and the action ID. This test builds the tree without a device and taps the button directly.

<<< @/../examples/main/mobile-update-test.te{te}

The button on revision 8 sends `(8, 4)`. Queue this pair in the host and call `session.dispatch(revision, action)` outside synchronous rendering. If the revision is stale, get the current view with `session.view()`. Attaching a fresh revision to an old action could trigger a different button.

## From download to confirmation

1. Set the application, release, base digest, channel, platform, architecture, keys and the `teyra-bytecode` profile with ABI `mobile-app-1` in `Policy`. Bundle a compatible interpreter with the base application.
2. Pass a host-selected HTTPS URL to [`downloadMobileAppUpdate`](/en/sdk/api/std/update/#item-downloadMobileAppUpdate). The SDK compares `now` against `expires` in the manifest. Give the network operation a separate absolute `deadlineNanos` on the monotonic clock. A `Staged(id)` response means a package is ready. The current screen stays active.
3. At launch call `openMobileAppSession` with the bundled program path, initial integer state and a list of allowed host capabilities. Read `view()`, build the tree and present it. Call `markPresented(view.revision)` only once the screen appears. A previously confirmed program can return `Ok(false)`.
4. When `screen.request` is present, buttons temporarily render as text. After presentation, invoke `runMobileAppTask` for that revision. The host checks the user’s permission to perform the action. Its handler returns `Future<Result<int, string>>`. The program receives an integer on success or a failure event. Render the returned view.
5. If the first trial frame fails, call `rejectPresentation` with that revision. Release the session with `close()` when work ends.

## Why journal the decision before launch

The internal journal lets you test recovery without a network or filesystem. In this test the first release is confirmed. The second starts, then the process exits before confirmation. The next launch selects the first release and remembers that sequence 2 has already been used.

<<< @/../examples/main/mobile-recovery-test.te{te}

The IDs and tokens are synthetic. [`std/update/internal/state`](/en/sdk/api/std/update/internal/state/) isolates journal transitions. In an application the session issues tokens and persists decisions under a lock.
