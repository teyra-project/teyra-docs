# Links, launch at login and windows

A notebook app opens a note from a link, handles a second link while running and lets the user hide its window in the notification area. We’ll decide when to show the note, restore the right window after a restart and handle a missing tray icon.

The first five examples work in Preview 6 and on `main`. They use test callbacks, so the browser and system settings stay closed. Run the first test from the documentation project root.

```sh
teyra test examples/desktop-lesson-links-test.te --memory-check
```

## Receive a link to a note

The [link router](/en/sdk/api/std/system/links/#item-openLinkRouter) maintains two queues. Call `register()` before the first `receive`. Pass `coldStart = true` for a launch link and wait until the window is ready before navigating to the note.

<<< @/../examples/desktop-lesson-links-test.te{te}

The return type of `receive` is `Result<LinkDelivery, LinkError>`. Success means the event is already queued. Navigate when reading the queue to avoid opening a note twice.

The first nonempty call to `takeColdStart()` returns the queued launch links and ends the launch phase. A second delivery with `true` now fails with `DuplicateColdStart`. Use `false` for links delivered while the app is running. Each call to `drainWarm()` returns those links in arrival order and empties the queue.

For `https://notes.example/note/18`, `receive` returns `Err` with `AssociationUnverified` until the host confirms the association. The test simulates an OS reply with [verifyAssociation](/en/sdk/api/std/system/links/#item-LinkRouter.verifyAssociation). In the app, pass the host’s verification result for that specific domain. Check the route and the user’s access to the requested note before showing it.

The [platform backend](/en/sdk/api/std/system/links/platform/#item-platformLinkBackend) supports different associations on each OS. For `universalHosts`, the macOS host checks the app’s Associated Domains entitlement. The Linux and Windows adapters reject a nonempty `universalHosts` list. Leave both web host lists empty when registering the custom `notedemo` scheme with these adapters.

On Windows and Linux, [nativeInboundURL](/en/sdk/api/std/system/links/platform/#item-nativeInboundURL) reads launch arguments. On `main`, it checks the first user argument too. Preview 6 skips that argument and can miss the only URL.

In Preview 6, call `close()` only after `register()` succeeds. Otherwise the router asks the host to remove schemes it never registered. On `main`, closing an unregistered router skips that step.

## Send a link to another application

The Help button can use [openExternalURL](/en/sdk/api/std/system/open_url/#item-openExternalURL) to ask the OS to open a page. The test uses [openURLWithBackend](/en/sdk/api/std/system/open_url/#item-openURLWithBackend) to run the same URL checks with a callback of our choice.

<<< @/../examples/desktop-lesson-outbound-test.te{te}

| Address | Result | What the callback did |
| --- | --- | --- |
| `https://notes.example/help` | `Ok(Requested)` | Accepted the request. The page may still fail to load. |
| `mailto:help@notes.example` | `Ok(Rejected)` | Returned `false`. |
| `notedemo://note/17` | `Err` | Never ran. The validator accepts only `http`, `https` and `mailto`. |

After three attempts, the call count is two. The callback can also return `Err`, so keep the error message for diagnostics.

## Configure launch at login

Start with a [registration plan](/en/sdk/api/std/system/install/platform/#item-loginItemPlan). The initial `enabled = true` describes the requested setting. Changing a copy leaves both the original plan and the user’s settings intact.

<<< @/../examples/desktop-lesson-startup-test.te{te}

Read the current state with [NativeLoginItem.status](/en/sdk/api/std/system/install/native/#item-NativeLoginItem.status). On Windows, the `RunKey` plan uses a value in the current user’s `Run` registry key. On Linux, the `Autostart` adapter looks for `org.example.notes.desktop` based on the app ID. The plan’s `command` field contains an example path.

On macOS, use [loginAtStartupStatus](/en/sdk/api/std/system/startup/macos/#item-loginAtStartupStatus) to read the `SMAppService` status. If the query failed, show an unknown state and discard the raw code.

| Code | Status | What to show |
| --- | --- | --- |
| 0 | `NotRegistered` | Offer to enable launch at login. |
| 1 | `Enabled` | Show the toggle as on. |
| 2 | `RequiresApproval` | Offer to open System Settings for approval. |
| 3 | `NotFound` | Explain that the system could not find the app service. |

Call [setLoginItemRegistration](/en/sdk/api/std/system/startup/macos/#item-setLoginItemRegistration) when the user changes the toggle, then read the status again. To open the settings pane, call [requestOpenLoginItemsSettings](/en/sdk/api/std/system/startup/actions/macos/#item-requestOpenLoginItemsSettings). The `RequestedOpen` receipt confirms that the request was sent. Refresh the status when the user returns.

## Keep a way back to a hidden window

On a close request, the [coordinator](/en/sdk/api/std/system/tray/platform/#item-trayWindowCoordinator) calls `hide` only when hiding is enabled and the icon is available. Otherwise it calls `quit`. Give the “Show notes” command a stable ID such as `show` so translating the label leaves the action intact.

<<< @/../examples/desktop-lesson-tray-test.te{te}

If the icon disappears, `trayAvailability(false)` changes how the next close request is handled. A hidden window stays hidden. Call `restore()` and check `hidden()`. The result is `Unchanged` both when the window was successfully restored and when it was already visible.

| Task | What to check |
| --- | --- |
| Install the icon | [trayPlatformNativeReadiness](/en/sdk/api/std/system/tray/platform/#item-trayPlatformNativeReadiness) tells you whether the platform lists an adapter. Handle the result of [trayPlatformNativeItem](/en/sdk/api/std/system/tray/platform/#item-trayPlatformNativeItem) before enabling hide on close. |
| Control the window | [trayWindowPortForHost](/en/sdk/api/std/system/tray/platform/#item-trayWindowPortForHost) takes a window number on macOS. It returns `Err` on Windows and Linux. Supply your own `TrayWindowPort` there. |
| Handle a shell restart | Call [recover](/en/sdk/api/std/system/tray/native/#item-TrayNativeItem.recover) on the existing tray item. If recovery fails, show the window again. Call `dispose()` when quitting. |

For pop-up reminders, see [Notifications](/en/sdk/system/notifications/).

## Restore the windows and focus

The [std/system/windows](/en/sdk/api/std/system/windows/) module models windows across operating systems. Save a snapshot and its generation before calling `shutdown()`. The second window in the example sits to the right of the note list and should regain focus.

<<< @/../examples/desktop-lesson-windows-test.te{te}

1. [windowSnapshotJson](/en/sdk/api/std/system/windows/#item-windowSnapshotJson) saves the window list and `focused`. Store the generation separately. When parsed, `restoredGeometry` defaults to `null` and `quitRequested` to `false`.
2. [windowRestorationPlan](/en/sdk/api/std/system/windows/platform/#item-windowRestorationPlan) checks for a nonzero generation, unique IDs and a matching window for the saved focus ID. A plan accepts up to 32 windows with scale factors from 1 to 4. A regular session accepts up to 64 windows.
3. A new `windowSession` selects the first window. Call `focus(id)` with the saved ID and pass that choice to the window host. Closing the last window sets `quitRequested`. Keep the window in the session when hiding it in the tray.

If the OS launches a second process, use [singleInstanceBridge](/en/sdk/api/std/system/windows/platform/#item-singleInstanceBridge) with a transport to forward its request to the primary process. The [singleInstance](/en/sdk/api/std/system/windows/#item-singleInstance) queue lives in one process.

Pass a limit from 0 to 64 to [receive(maximum)](/en/sdk/api/std/system/windows/platform/#item-SingleInstanceBridge.receive). On `main`, an oversized transport reply returns `Err`. In Preview 6, check the length of the returned array before processing it.

## Read one D-Bus message on Linux

This example requires `main`. In Preview 6, the connection has no `close()` method. You can check the Linux code without connecting to the bus.

```sh
teyra check examples/main/desktop-lesson-dbus.te --target x86_64-unknown-linux6.1-gnu
```

<<< @/../examples/main/desktop-lesson-dbus.te{te}

With no arguments, the program prints `Pass --read-one to inspect the Linux session bus` and exits with status 0. On Linux, `--read-one` opens a [private connection](/en/sdk/api/native/linux/DBus/#item-openSession) and checks its queue once. On other systems, that option writes `Linux session bus required` to standard error and exits with status 1.

[takeMessage](/en/sdk/api/native/linux/DBus/#item-DBusConnection.takeMessage) returns `Ok(null)` when the queue is empty. The example then prints `No message waiting`. For a message with a `member` header, it prints the method or signal name. [poll](/en/sdk/api/native/linux/DBus/#item-DBusConnection.poll) discards up to 16 messages. Calling it before `takeMessage()` could discard the event you need.

The inner `defer` calls `message.unref()` after reading the header. The outer one closes the connection even on a read error. On `main`, copies of the same handle share its state. Releasing it again through another copy returns `false`.
