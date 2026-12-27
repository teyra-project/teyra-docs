# Saving preferences and drafts

A locale preference needs to initialize a model and stay in sync. A draft needs a way to detect that a second editor has already saved a new version.

## Bind a store to a key

[`persist`](/en/sdk/api/std/storage/#item-persist) takes a model, scope, key, storage box and codec. A codec converts a stored string to `T` when reading and turns `T` back into a string when writing. Both operations return a `Result`. For `Json` use `jsonCodec()`.

<<< @/../examples/store-persistence-test.te{te}

1. Connecting restores `"ru"` from storage into the given scope.
2. Writing the store inside `scoped` updates the key. The storage subscription feeds external writes back to the model.
3. `stop()` disconnects the two. The final write leaves the model at its previous value.

`memory()` keeps values for the life of this process. For disk storage, pass `MMKVOptions` to `open` or `openAsync` and handle opening errors. A custom `StorageBox` needs a working `watch` or `watchResult` to observe external changes. The default watcher sends nothing.

When the format changes, [`migratePayload`](/en/sdk/api/std/storage/migration/#item-migratePayload) lets you try the migration steps before writing. `migrateStoredValue` reads the original value again before saving. Use KV for an atomic version check across concurrent writers.

## Save only if the revision matches

[`KvStore`](/en/sdk/api/std/storage/kv/) stores bytes. Expect revision `0` for creation and the revision you read for an update. On `RevisionConflict`, reload and decide how to merge. Retrying blindly with the latest revision overwrites someone else's work.

<<< @/../examples/kv-revision-test.te{te}

The second write at 110 lives for 50 **nanoseconds**. The key becomes available at 160. Its replacement gets a fresh revision so stale editors cannot mistake it for the original. In `KvPutOptions`, `ttlNanos = -1` selects the policy default and `0` disables expiry.

## When to add a cache

The [KV cache](/en/sdk/api/std/storage/cache/) stores bytes, measures time in nanoseconds and leaves the shared KV store open on close. Close the KV store once the last consumer finishes. For typed values and shared loads of the same key, use [`std/cache`](/en/sdk/state/cache/). That API takes **milliseconds**.
