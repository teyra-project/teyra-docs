# HTTP and HTTPS requests

Start with [`std/net`](/en/sdk/api/std/net/) for status, headers and response text. Match the function to the scheme. `fetchHttps` handles `https://`, while `fetch` accepts `http://`.

<<< @/../examples/fetch.te{te}

This example makes a real request. A 2xx response exits with `0`. Other HTTP statuses are printed and produce exit code `1`. A transport or text decoding error reaches `Err` and returns `2`.

`Request.json` takes serialized text and sets the content type. `withHeader` returns the updated request, appending another value even if the name already exists. `Response.header` returns the first case-insensitive match.

## Decode a value against a schema

On **main**, [`std/net/fetch`](/en/sdk/api/std/net/fetch/) provides a client with a base URL and an injectable transport. The test answers requests locally. Requests to the same path show where status handling occurs.

<<< @/../examples/main/http-client-test.te{te}

| Method | Result for HTTP 404 |
| --- | --- |
| `send` | `Ok(Response)` with headers, status and body. |
| `get<T>` | `Err("HTTP 404")`, skipping JSON decoding. |
| `request<T>` | Your decoder decides. Here it returns `Ok(false)`. |

`baseUrl` and `token` are evaluated per request so the client can read the current [model scope](/en/sdk/state/scopes/). Paths start with a single `/`. For a DELETE returning 204 with an empty body, use `send` because `delete<T>` expects JSON. For requests tied to screen state, see [queries](/en/sdk/state/query/).

## Bound time and size

For an image or an archive use `ByteRequest` and [`fetchBytesBoundedUntil`](/en/sdk/api/std/net/#item-fetchBytesBoundedUntil). Supply an absolute monotonic deadline in nanoseconds and a byte limit. The result contains the entire buffer. To receive events individually over a long-lived connection, see [SSE](/en/sdk/network/websocket/).
