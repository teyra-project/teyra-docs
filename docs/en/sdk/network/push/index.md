# Push and the outbox

A new email can trigger three distinct events. The server accepts a job, the provider accepts the message and the user opens the notification. Record these events separately.

## Opening a notification

On a device, [`devicePushProvider`](/en/sdk/api/std/notifications/push/device/#item-devicePushProvider) chooses the provider. After permission is granted, call `registerDevicePush`. The host delivers the token asynchronously.

<<< @/../examples/push-open-test.te{te}

Here `publishPushNotificationOpen` simulates the host event. The last open is held until a handler is installed. Install one handler on the UI thread, pick a screen from an allowed set and check access to its data. The SDK remembers the last 32 provider and ID pairs in the process. [Local notification](/en/sdk/system/notifications/) actions have a separate route.

## Device bindings

Store a revision alongside account, installation and provider IDs on the server. Repeating a token keeps its revision. Advance the revision when the token changes.

<<< @/../examples/push-tokens-test.te{te}

An old HTTP response can arrive after token rotation. Pass the binding used for that attempt to `invalidate`. This test checks that revision 2 remains active.

## Retry timing

<<< @/../examples/push-queue-test.te{te}

The queue uses milliseconds. The policy `pushRetryPolicy(3, 100, 1000)` allows three attempts including the first. A failure at 1100 schedules another attempt in 200 ms. The second failure waits 400 ms. The third ends delivery. Reading `due` takes a snapshot without claiming entries. Use one worker or coordinate consumers in a custom store.

For recovery across restarts, use a persistent SQLite path. The test uses `:memory:` to keep data inside one connection.

<<< @/../examples/push-sqlite-test.te{te}

## Reading the response

On `main`, pass the delivery provider to [`classify`](/en/sdk/api/std/notifications/push/provider/#item-PushTransportResponse.classify). An `INVALID_ARGUMENT` error can describe the payload. The [FCM token guidance](https://firebase.google.com/docs/cloud-messaging/manage-tokens) explains when a registration can be removed.

<<< @/../examples/main/push-response-test.te{te}

| Result | Action |
| --- | --- |
| HTTP 2xx | Complete the attempt. An open is still unconfirmed |
| 429, 5xx, network failure | Back off according to policy. Consider `retryDelayMillis` when managing retries yourself |
| Invalid payload or address | Correct the request and keep the binding |
| Confirmed unregistration | Retire the revision used for the attempt |

## Server integration

1. Load settings via [`loadPushBackendConfig`](/en/sdk/api/std/notifications/push/backend/config/#item-loadPushBackendConfig). Keep provider keys on the server. Use `main` for network delivery, where signing uses encoded [JWS](https://www.rfc-editor.org/rfc/rfc7515.html#section-5.1) segments. Preview 6 built malformed assertions.
2. Create a [configured service](/en/sdk/api/std/notifications/push/backend/service/#item-pushBackendServiceFromConfig) or an [SQLite-backed service with an owner](/en/sdk/api/std/notifications/push/backend/sqlite/#item-openSqlitePushBackend). Keep the latter’s `store` and close it after stopping delivery.
3. Mount [routes](/en/sdk/api/std/notifications/push/backend/routes/#item-mountPushBackendRoutes) behind app authorization. Check the account against the session for `POST /push/tokens/register` and `POST /push/tokens/unregister`. Restrict `POST /push/send` to trusted senders.
4. The send route enqueues work. Run `deliverDue` from a worker loop and inspect `outcomes().recent(limit)`. Use `deliver` for a single immediate attempt.

JWT issue times use seconds. Native transports take an absolute monotonic deadline in nanoseconds. [Web Push](/en/sdk/api/std/notifications/push/platform/#item-webPushPlan) has a separate path with subscription keys and VAPID signing. The resulting plan still needs a sender.
