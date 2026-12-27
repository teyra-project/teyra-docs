# Clipboard, sharing and drag and drop

A team invitation often has two actions. Copy link writes the address to the clipboard. Share sends it to an application chosen by the user. A drag session is useful for dropping the invitation into an open note.

## Copy a link

Call [nativeClipboard](/en/sdk/api/std/system/share/platform/#item-nativeClipboard) in response to a user action. Show “Copied” only after `Ok`. If the clipboard is unavailable, keep the text selectable.

<<< @/../examples/clipboard.te{te}

[NativeClipboard](/en/sdk/api/std/system/share/platform/types/#item-NativeClipboard) has separate operations for text and files. `changeCount` returns a change marker. Check whether the app needs the contents before reading. For tests, use a separate named clipboard if the host supports one.

## Validate a share payload

| What to send | Constructor |
| --- | --- |
| Text or a visible link | [shareText](/en/sdk/api/std/system/share/#item-shareText) |
| A list of files | [shareFiles](/en/sdk/api/std/system/share/#item-shareFiles) |
| URIs the recipient can access | [shareUris](/en/sdk/api/std/system/share/#item-shareUris) |

<<< @/../examples/share-payload-test.te{te}

The example uses placeholder absolute paths. `validateSharePayload` checks the shape and bounds of the data, including the 32-item limit. It does not open files. Before a real handoff, make sure the recipient can read the files. For mixed content, send text and files in separate actions.

## Wait for a decision

[nativeShareTargets](/en/sdk/api/std/system/share/platform/#item-nativeShareTargets) requests destinations for a particular payload. Display the list, then pass the selected target and the same data to `present` on a [nativeShareHandoff](/en/sdk/api/std/system/share/platform/#item-nativeShareHandoff) controller.

In this test for `main`, control has passed to another application and the host cannot withdraw the offer.

<<< @/../examples/main/share-handoff-test.te{te}

- `Presented` means a handoff is active. Pass the recipient’s actual decision to `complete(accepted)` once the host reports it.
- On `main`, `cancel() == Ok(false)` may mean an offer has already reached the destination. Avoid promising that the recipient cannot see it.
- `close` ends the local session and returns the number of confirmed cancellations. On `main` you can retry a failed close. Local status does not establish delivery or a read receipt.

## Drag selected text

[dragSession](/en/sdk/api/std/system/share/#item-dragSession) models a drag inside one application. Here a user copies a title into a note. After `drop`, check the result and the ID of the area that accepted the text.

<<< @/../examples/drag-and-drop-test.te{te}

For cross-process transfers, [externalDrag](/en/sdk/api/std/system/share/platform/#item-externalDrag) tracks source and destination identities and an offer generation. A visible system drag uses [nativeDragTransport](/en/sdk/api/std/system/share/platform/#item-nativeDragTransport), which may require a window and an originating pointer event.
