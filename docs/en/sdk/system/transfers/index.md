# Resumable transfers

Continuing a download after a restart requires the partial file, a committed position and a way to check whether the source has changed. The SDK separates these responsibilities.

| Task | Entry point |
| --- | --- |
| Custom byte source and integrity check | [runTransfer](/en/sdk/api/std/system/transfers/#item-runTransfer) |
| On-disk staging file and journal | [withTransferSpool](/en/sdk/api/std/system/transfers/posix/#item-withTransferSpool) on macOS and Linux |
| Custom background execution | [backgroundTransfer](/en/sdk/api/std/system/transfers/platform/#item-backgroundTransfer) with an application adapter |
| Mobile system queue | [Downloads](/en/sdk/api/std/system/transfers/mobile_downloads/) and [uploads](/en/sdk/api/std/system/transfers/mobile_uploads/) |

## Set a retry budget

The following policy allows five attempts in total. The four delays before retries are 500, 1000, 2000 and 2000 ms. Choose `transferNoRetry()` for an operation that cannot safely run twice.

<<< @/../examples/transfer-backoff-test.te{te}

An I/O failure returns `Err` to the caller. For a transient failure, call `controller.fail(message, nowMillis)` and inspect the state. On `Retry` save `descriptor()` and wait until `nextAttemptMillis`. Call `resume` with a fresh size, ETag and time. Your application schedules the next call.

## Recover from disk

This `main` test runs on macOS and Linux on arm64 or x86‑64. It uses a temporary directory and an in-memory byte source. The first session writes `hello`. The second reads the journal and transfers only ` world`.

<<< @/../examples/main/transfer-resume-test.te{te}

Both parts are short here. For a large file, feed the stored prefix to `hashChunk` in order, reading up to 256 KiB at a time. Check the number of bytes read. The checksum must cover the entire file. If an expected checksum is set and the prefix is missing, `runTransfer` fails before writing. Without an expected checksum you can resume without replaying the prefix, in which case the result has a `null` `digestSha256`.

### Recovering from a failure

- If the file is longer than the journaled position, verify its identity and remove the uncommitted tail with `truncateTo`. If it is shorter, stop before resuming from that journal.
- Compare the remote length and ETag with the response. Use the full object size in `TransferChunk.totalBytes`. Deliver at most the requested `maximum` bytes.
- `progress.completed` means the last byte was reached. The controller's `Completed` state confirms publication. If the final checkpoint failed, the file may already be in place.
- In production, save `identity()` alongside your journal before renaming. On recovery compare the device and inode with `destinationIdentity`, then check the size and contents. If the rename succeeded, repair the journal without republishing.
- `close` keeps the partial file for a future attempt. To abandon the transfer explicitly, call `discard` on the open spool.

## Hand a job to the phone

Check `mobileBackgroundDownloadsAvailable()` or `mobileBackgroundUploadsAvailable()` before offering background transfers. A job key contains 64 lowercase hexadecimal digits. The maximum file size is 50 MiB. A download in `Ready` exposes a private copy. Verify it before display or publication.

The built-in upload uses `PUT <resource>/parts/<index>` starting at index 0 followed by `POST <resource>/complete`. Configure up to 200 parts with a part size of 32 to 512 KiB. Supply previously acknowledged indices in `received`.

### When to use a custom adapter

On `main` [androidTransferStart](/en/sdk/api/std/system/transfers/native/#item-androidTransferStart) accepts a new download at offset zero. [DownloadManager](https://developer.android.com/reference/android/app/DownloadManager) schedules resumption itself. Calling `androidTransferResume` manually returns an error.

For a custom operation, [androidWorkManagerStart](/en/sdk/api/std/system/transfers/native/#item-androidWorkManagerStart) passes the JSON from `transferCheckpointJson` to `inputData` under `teyra.transfer`. The Worker class implements the transfer. [WorkManager](https://developer.android.com/reference/androidx/work/WorkManager) exposes job state by UUID. While a query is pending, polling returns the last known state. Release the local token with `nativeTransferClose` after use.
