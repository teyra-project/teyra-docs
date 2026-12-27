# Redis and RESP streams

The [Redis client](/en/sdk/api/std/db/redis/client/) handles TCP and RESP parsing on macOS and Linux. For bytes from another transport or a captured exchange, use the [RESP codec](/en/sdk/api/std/db/redis/resp/) and [pipeline decoder](/en/sdk/api/std/db/redis/pipeline/).

## Two replies and three events

The server sends a `+OK` reply, an unsolicited `notice`, the integer reply `3` and the start of a new `$5` value. Counting every event as a reply would deliver the notification to the second command. `drainReplies` counts only replies while preserving the order of all events.

<<< @/../examples/redis-stream-test.te{te}

The remaining six bytes include the line ending after `$5`. A complete reply needs three more payload bytes and a CRLF pair. `NeedMore` with `consumed == 0` means you should keep the whole suffix. Handle frame limits and invalid input separately.

## Choose an operation

| Scenario | Call |
| --- | --- |
| Keep the connection with the caller | `executeInPlace` or `executeInPlaceUntil` |
| Transfer ownership and get the client back on success | `execute` |
| Send commands together and read ordered replies | `executePipeline` or `executePipelineUntil` |
| Collect push notifications received during requests | `takePushes` |
| Dedicate a connection to Pub/Sub | `subscribeRedis` and `pollRedisSubscription` |

The basic operations block the calling thread. To bound the wait, supply a shared absolute deadline in monotonic nanoseconds. If the connection drops after sending `INCR`, check the state before retrying. The command may already have changed the counter.

To end a subscription gracefully, call `cancelRedisSubscription`, read the acknowledgements and release the connection with `closeRedisSubscription`. See [Streams](/en/sdk/api/std/db/redis/streams/) to append entries or read a range, and [topology](/en/sdk/api/std/db/redis/topology/) for MOVED, ASK and primary discovery through Sentinel.
