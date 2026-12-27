# Handling an HTTP request

A reporting service needs to negotiate the response format, limit export frequency and accept uploaded data. You can test each decision without starting an [HTTP server](/en/sdk/network/server/).

## What the client can accept

`selectMedia` picks one of the **server's** formats using the `Accept` header. `Ok(null)` means none is acceptable. `Err` signals a parsing failure. Keep the two outcomes separate so a malformed request cannot accidentally select the default.

<<< @/../examples/http-preferences-test.te{te}

The client accepts any format at weight 0.8 and explicitly excludes HTML. The more specific HTML rule takes precedence. JSON wins. The SDK stores `q` in thousandths, so 0.8 becomes 800. Use `selectLanguage` to negotiate locales.

For a complete response, [`compressResponse`](/en/sdk/api/std/web/compression/#item-compressResponse) skips `HEAD`, empty bodies, already encoded responses and responses marked `no-transform`. A request without `Accept-Encoding` leaves the body unchanged. When used separately, `selectCompressionCodec` accepts the first offered codec for a missing header.

## Two requests per second

A fixed window divides time into equal buckets. A client can exhaust two budgets in a short burst spanning a boundary. A sliding window releases each slot one interval after its admission.

<<< @/../examples/http-window-test.te{te}

At 999 ms both slots are taken. The first one opens in 1 ms, so `retryAfterSeconds` rounds up to 1. At 1000 ms a new request fills the available slot and the next slot opens at 1500 ms.

- Pass milliseconds from one monotonic clock. `resetAtMillis` belongs to the same time domain.
- Bound storage with `maxKeys` and `maxPerKey`. Their product must fit within 1,000,000. Separate processes have independent in-memory counters.
- Supply a shared atomic counter to [`rateLimitPluginWith`](/en/sdk/api/std/web/rate_limit/#item-rateLimitPluginWith). For per-user budgets pass `keyFromUser` a lookup that already knows the authenticated user ID.

On `main` each sliding window uses its own duration during cleanup. In Preview use separate stores for different intervals. On either version keep the policy stable for a given key.

## Uploads and temporary files

A multipart boundary can span buffers. This test deliberately reads seven bytes at a time. `sourceFromBytes` holds the whole input in memory. In the application, pass [`parseStream`](/en/sdk/api/std/web/multipart/#item-parseStream) a source of chunks from the incoming stream.

<<< @/../examples/multipart-upload-test.te{te}

The SDK removes temporary files on a parse error. After success the form's recipient owns cleanup. Register `defer` immediately. The explicit `cleanup` call at the end lets the test inspect the deletion count and filesystem. Copy anything you need to keep before cleanup.

## Session lifetime

[`issue`](/en/sdk/api/std/web/session/#item-issue) signs session data. The token contents remain readable. Times here use **Unix seconds**. The session starts at issuance and ends just before `expiresAt`.

<<< @/../examples/session-expiry-test.te{te}

`decode` authenticates the signature and extracts the payload. At the handler boundary use `verify` to check time as well. `reissue` preserves the identifier, while `rotate` issues a new one. The old signed token does not automatically become invalid. If immediate revocation matters, also check the session against a store.

| Task | Call |
| --- | --- |
| Set and delete a cookie at the same domain and path | [`serializeCookie`](/en/sdk/api/std/web/session/#item-serializeCookie), `clearCookie` |
| Check the origin before invoking the handler | [`checkOrigin`](/en/sdk/api/std/web/middleware/#item-checkOrigin) |
| Bind a CSRF token to a session | `csrfIssue` and [`csrfCheck`](/en/sdk/api/std/web/middleware/#item-csrfCheck) with the same binding |
| Render configured headers including CSP | [`securityHeaders`](/en/sdk/api/std/web/middleware/#item-securityHeaders) |
| Send HTTP bytes through a router without sockets | [`HttpTestClient.send`](/en/sdk/api/std/server/test/#item-HttpTestClient.send) |

## Duplicate webhook deliveries

Verify the original request bytes. Serializing JSON a second time can change field order or spacing. Share one `WebhookVerifier` across handler calls so it can remember accepted IDs.

<<< @/../examples/webhook-replay-test.te{te}

The event timestamp uses seconds while the injected clock uses milliseconds. `verifyWebhookSignature` keeps no history. `WebhookVerifier` has bounded capacity and can evict older IDs. When an operation must happen once even across restarts, store the processed ID alongside the operation's result.

[`WebhookSender.deliver`](/en/sdk/api/std/web/webhooks/#item-WebhookSender.deliver) makes one attempt. Inspect `outcome.delivered` even for `Ok`. A transient failure can set `nextRetryAtMillis`. `deliverWithRetry` calls the supplied sleeper between attempts. On Preview use `jitterPercent: 0` for multiple retries to avoid an integer overflow. On `main` the regression test covers all 16 possible attempt numbers.
