# Picking and importing documents

A user picks a file in a cloud folder. If you only need a header, read it in the selection callback. If you need the file later, keep an app-owned copy or a bookmark. A stored path alone grants no lasting access.

| Goal | Call | What the app keeps |
| --- | --- | --- |
| Read a small document | [pickDocumentBytes](/en/sdk/api/std/system/documents/dialogs/#item-pickDocumentBytes) | The name and bytes in memory |
| Upload a large file later | [importDocumentFile](/en/sdk/api/std/system/documents/dialogs/#item-importDocumentFile) | A new app-owned file |
| Give the user a file | [exportDocumentFile](/en/sdk/api/std/system/documents/dialogs/#item-exportDocumentFile) | The app’s original file |
| Stage photos and videos | [pickMedia](/en/sdk/api/std/system/documents/media/#item-pickMedia) | Temporary files until `cleanup()` |

## Cancellation and failure

This test supplies a picker response so it never opens a window. [DocumentService.pick](/en/sdk/api/std/system/documents/#item-DocumentService.pick) returns an empty array on cancellation. The async [dialog functions](/en/sdk/api/std/system/documents/dialogs/) report the same outcome as `DocumentDialogError.Cancelled`. You can handle it silently. Offer an alternative for `Unavailable` and preserve the reason for `Failed(reason)`.

<<< @/../examples/picker-cancel-test.te{te}

## Keep a copy in the app directory

This `main` test creates a five-byte document and simulates its selection. Notice where `stageDocumentFile` runs. It needs the grant held during the callback. The copy remains readable after `withOpenFile` returns. The app chooses the destination and the operation fails if it already exists.

<<< @/../examples/main/document-import-test.te{te}

For a real window, use [documentDialogs()](/en/sdk/api/std/system/documents/dialogs/#item-documentDialogs) on the UI thread. On a phone, use asynchronous file import for later background work. A mobile in-memory batch can contain up to 16 files, 8 MiB each and 32 MiB total. The [staged batch limit](/en/sdk/api/std/system/documents/platform/types/#item-validateStagedDocumentBatchLimits) is 1 GiB total.

## One cover or several attachments

In `main`, [mediaFileRequest](/en/sdk/api/std/system/documents/#item-mediaFileRequest) selects the mode and filters. This test plans dialogs for two operating systems without displaying them. File filters guide selection. Inspect the [actual media container](/en/sdk/api/std/media/containers/) before decoding.

<<< @/../examples/main/picker-limit-test.te{te}

The low-level [panel port](/en/sdk/api/std/system/documents/platform/#item-nativeDocumentPanelPort) is for host integrations. On Android, forward the Activity result to `teyraAndroidDocumentResult`. While [nativeDocumentPending()](/en/sdk/api/std/system/documents/platform/#item-nativeDocumentPending) is `true`, the outcome is still unknown. After delivery, call `nativeDocumentTakeResult()` once. The [Android photo picker](https://developer.android.com/reference/android/provider/MediaStore#EXTRA_PICK_IMAGES_MAX) has a device-specific selection limit.

## Reopen a document after restart

On `main`, the creation time round-trips with millisecond precision beyond 32-bit values. This test uses synthetic bookmark data. The caller supplies the revocation flag, so a valid and recent record can still be `Revoked`.

<<< @/../examples/main/bookmark-test.te{te}

Match the app ID and path. If the user revoked access, request a fresh selection. Pair every successful [SecurityScopeLease.acquire](/en/sdk/api/std/system/documents/platform/#item-SecurityScopeLease.acquire) with `release` on the same port, including error exits. Release before calling `restart`. On `main` revocation blocks future acquisition and keeps an outstanding access to be released.
