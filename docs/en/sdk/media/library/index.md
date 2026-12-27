# Custom galleries

For an attachment button, start with the [system file picker](/en/sdk/system/documents/). To show photos in your own grid before the user selects anything, use [MediaLibrary](/en/sdk/api/std/system/media_library/#item-MediaLibrary.open) on `main`. Reading device photos requires a mobile host with library access.

## Obtain permission

Call `MediaLibrary.open(scope)` in the scope of the screen model. Opening reads the current status. Show the system prompt through `requestAccess` in response to a user action. For a profile photo, pass `new MediaKinds { videos: false }`.

The `access` signal reports separate `photos` and `videos` permissions. With limited access, show the authorized assets. Offer `manageLimitedAccess` when `canManageLimited` is true. Call `refresh()` to read permissions immediately on return from settings.

## Load a page

Start with an empty cursor. Leave `album` empty for the full collection or take an `id` from the result of `albums()`.

<<< @/../examples/main/media-page.te{te}

| Result | Action |
| --- | --- |
| Nonempty `cursor` | Pass it back with the same album and filter. |
| Empty `cursor` | Stop requesting pages. |
| `MediaFailure.Stale` or a `changed` event | Reset the cursor, reload the first page and replace old thumbnails. |

The default page size is 60. This example requests six rows for a four-column grid. The screen receives identifiers and dimensions while originals stay on the device or in the cloud.

## Test thumbnail lifetime

This test supplies mobile host responses through `connect`. It has one photo and a next page. Creating an `ImageSource` defers pixel reads until `load()`, so metadata alone is sufficient for the test.

<<< @/../examples/main/media-library-test.te{te}

Use `await` in the application. In the test, `runReady` lets the prepared response finish. Disposing the scope invalidates the image source. A permission or library revision change also clears the thumbnail cache.

## Transfer originals

Collect unique IDs in selection order and call [materialize](/en/sdk/api/std/system/media_library/#item-MediaLibrary.materialize). Pass 1 to 16 assets within `maximumItems`. Set `maximumFileBytes` per file and `maximumTotalBytes` across all files.

Use the third argument to show progress on slow downloads. Keep the temporary paths in `selection.files` until all readers finish. After copying or uploading, call [cleanup](/en/sdk/api/std/system/documents/media/#item-MediaSelection.cleanup) and handle deletion errors. Use `library.close()` to cancel outstanding library operations.

## Two windows, one observer

On `main` two calls to `MediaLibrary.open` share one system observer. Closing a window leaves events active in the other. Subscribe to `changed` in the screen's scope so the subscription and library have the same lifetime.

For [connect](/en/sdk/api/std/system/media_library/#item-MediaLibrary.connect), pass copies of a single `MediaBridge` to share a service. Independently constructed bridges own separate observers. If a driver temporarily fails to stop watching, calling `close` again retries that release. A second close after success does nothing.

On `InvalidResponse`, stop pagination and check the source data. Each page needs unique IDs, the requested file kinds and nonnegative dimensions. A nonempty next cursor must differ from the input cursor. Discard responses that arrive after the screen closes.
