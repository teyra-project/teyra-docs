# Bounded caching and expiry

A product catalog loads items by ID. Several components might request the same one within a second. [`Cache<K, V>`](/en/sdk/api/std/cache/) lets them share a load while bounding stored entries. For loading and error state tied to one screen, see [queries](/en/sdk/state/query/).

## When is an entry fresh?

The caller provides time in milliseconds. Use a consistent time base across all operations on an instance. A test can step across the expiry boundary without any timers or delays.

<<< @/../examples/cache-clock-test.te{te}

The entry lives from 100 ms up to but excluding 150 ms. `contains` checks for a live key. `purgeExpired` removes expired entries. This matters when reporting `size`, which counts stored entries.

| Request | Effect |
| --- | --- |
| `get` | A hit updates eviction order when `touchOnGet` is on. |
| `peek` | Reads a copy while preserving recency. |
| `getOrLoad` | Concurrent misses on the same key share a `Shared<V>` result. A later request can retry a failed load. |
| `getOrLoadWithSignal` | Cancelling one waiter leaves the load running for the others. |
| `clear` | Removes stored entries. A load in progress can repopulate the cache. |
| `close` | Rejects new work and cancels active loads. The return flag indicates whether cancellation occurred. |

## Choose a budget

The example assigns a weight of one to each entry, sufficient when counting items. For images of different sizes, set `maxBytes` and weigh decoded pixels using the row stride. For parsed documents, [`DecodedCache`](/en/sdk/api/std/cache/decoded/) uses the original source length in UTF-16 units. The parsed value can occupy more memory.

**Try it.** Change the lifetime to zero while keeping the insertion time. Expect a live key at 150 ms and zero entries removed by `purgeExpired`. Call `clear` and verify that it removes one entry.

For byte storage, revision checks and nanosecond expiry see [persisting state](/en/sdk/state/storage/).
