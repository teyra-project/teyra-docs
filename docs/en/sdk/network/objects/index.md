# Object storage

An attachment list does not need to download every file. [`ObjectStore`](/en/sdk/api/std/storage/object/#item-ObjectStore) separates metadata and content operations.

| Task | Operation |
| --- | --- |
| Display names and sizes | Call `list` with a prefix. When `truncated` is set, use `nextContinuationToken` in the next request. |
| Check the size of one object | Use `head` to read metadata. |
| Read a file header | Give `get` an `ObjectRange { start, length }` and bound `maxBytes`. |
| Write or remove | `put` takes bytes and write options. `delete` returns a deletion result. |

## Bound retries

`openObjectStore` takes a synchronous `ObjectBackend`, limits, a retry policy and a clock. The initial call counts toward `maxAttempts`. An error with `retryable = false` returns immediately. Check whether an operation is safe to repeat before enabling retries on writes.

<<< @/../examples/object-retry-test.te{te}

The first failure advances the clock by 10 ns. The second delay would add 20 ns and exceed the 25 ns budget. The call returns `object.retry.elapsed` after two attempts. This budget is checked before waiting. An operation already in progress still needs its own transport timeout.

The default `ObjectClock.sleepNanos` does nothing. Supply a sleeper and a monotonic `nowNanos` for real delays. Keep synchronous work off the UI thread.

## Choose a provider

For [S3](/en/sdk/api/std/storage/s3/) pass the transport, client, credentials, bucket and `amzDate` clock to [`s3ObjectBackend`](/en/sdk/api/std/storage/object/#item-s3ObjectBackend). [R2](/en/sdk/api/std/storage/r2/), [GCS](/en/sdk/api/std/storage/gcs/) and [Azure Blob](/en/sdk/api/std/storage/azure_blob/) have dedicated modules. Check whether a function constructs a request or sends it. Keep tokens and response bodies out of errors in custom adapters.
