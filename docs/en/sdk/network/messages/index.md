# Queues and chat history

A file-processing queue gives one worker a job. Chat needs each connection to see the same message. Choose a mechanism based on who acknowledges delivery and which state should survive a restart.

| Requirement | Mechanism |
| --- | --- |
| Lease work and retry after failure | [`MessageQueue`](/en/sdk/api/std/messaging/queue/#item-MessageQueue) |
| Broadcast to connected clients in one process | [`InProcessBus`](/en/sdk/api/std/chat/broker/#item-InProcessBus) and [`ChatHub`](/en/sdk/api/std/chat/hub/#item-ChatHub) |
| Broadcast across processes | [Redis Pub/Sub](/en/sdk/api/std/chat/redis_broker/#item-connectRedisChatBroker) |
| Persist history and each consumer’s position | [`SqliteChatLog`](/en/sdk/api/std/chat/sqlite_log/#item-SqliteChatLog) |

## Lease a message

Give a worker 10 time units. This test uses nanoseconds. The first worker misses its deadline. Right at expiry a second worker gets the message. The attempt number increases and the lease token changes.

<<< @/../examples/queue-retry-test.te{te}

Pass the `QueueLease` returned by `claim` back to `ack` or `nack`. Tie side effects to a stable message ID. An external service may have performed the action before losing its response.

- `ack` removes the message. `nack` puts it back in its original position while attempts remain.
- `deadLetters(0)` returns retained dead letters up to queue capacity. `purgeDeadLetters` releases their IDs.
- `matchingSubscriptions` finds named filters. The caller handles fan-out.

**Main branch.** Each lease belongs to its issuing queue. `visibilityTimeoutNanos` must be positive. Account for this when moving from Preview 0.106.0-preview.6.

## Catch up after reconnecting

`join(client, null)` starts with new messages. If a client processed sequence 1 and disconnected, pass 1 to receive messages **after** it. When a cursor falls behind retained history, handle `ReplayGap` by reading missing frames from a log.

<<< @/../examples/chat-resume-test.te{te}

Publishing pumps the broker once. Call `pump` on readiness or on a schedule for frames from other publishers. Check `disconnected` and `dropped` in each `poll` result. Use `lostFrom` and `lostTo` to identify the recovery range.

With Redis each hub keeps its own replay window. On main the connection waits for subscription acknowledgment and retains frames read beyond the `pump` limit for the next call. Pub/Sub alone cannot recover messages missed during a disconnect.

## Recover after a consumer restart

**Main branch.** Use stable channel and consumer names. The test creates a temporary file, closes it and reopens it. After two deliveries, a smaller retry page of one preserves the ability to acknowledge both messages.

<<< @/../examples/main/chat-backfill-test.te{te}

`ack(last)` acknowledges **every** processed message through `last` inclusive. Assign different `consumer` names when two workers must advance independently. Use `replayAfter` to read history without moving the cursor. In an application keep the database in persistent storage.

## External brokers

[`std/messaging/nats`](/en/sdk/api/std/messaging/nats/) loads cnats. `next` returns `Ok(null)` on timeout. `nextBatch` waits for the first message and takes any others that are already available. After `drain` call `close` to release resources.

[`std/messaging/kafka`](/en/sdk/api/std/messaging/kafka/) requires librdkafka. Match the identifier returned by `send` to a report from `pollDelivery`. Commit the next consumer offset with `commit` after processing the batch.
