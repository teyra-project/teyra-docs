# HTTP server

A single route is enough for a health check. [`App.make`](/en/sdk/std/app/#item-App.make) creates an application, `get` registers a handler and `listen` accepts connections until shutdown.

<<< @/../examples/http.te{te}

Save the file as `src/main.te` and run `teyra run` in the project. In a second terminal issue a request.

~~~bash
curl http://127.0.0.1:46827/health
~~~

Expect `ok`. On a bind failure such as an occupied port, the program prints the cause and exits with status 1. To check the route table before binding, call `app.compile()`. For immediate registration errors use `tryGet`, `tryPost` and the other `try` variants.

On `main` you can put the host, port and path prefix in [`server api`](/en/sdk/std/net/server/). The declaration stores settings. To test `GET /v1/health` without starting a listener, join `api.prefix` and `"/health"` and pass the request to `app.dispatch`.

## Type path and query parameters

Decide where each value belongs. In `/notes/5?lines=4`, the number 5 identifies the record while 4 controls its presentation. Omitting `lines` should select the default.

<<< @/../examples/typed-server-test.te{te}

- `dispatch` takes a request in memory. The test checks success and HTTP 400 responses for a bad ID, type mismatch and unknown query field.
- `app.client(...)` dispatches in process even when given a URL. This lets you test client-side decoding.
- `app.httpClient(...)` selects a network transport. Pass the base URL in `ClientOptions.baseUrl`.

| Input | Methods |
| --- | --- |
| Headers or raw bytes | `get`, `post` and [`Context`](/en/sdk/std/app/#item-Context) |
| Path parameters only | `getPath`, `deletePath` |
| Fields after `?` | `getQuery` |
| JSON body | `postJson`, `patchJson`, `putJson` |
| Path, query and JSON | `postPathQuery` passes context, path, query and body in that order |

## One declaration for the handler and OpenAPI

On **main** a `routes` block from [`std/net/routes`](/en/sdk/std/net/routes/) supplies the route to both the handler and the API document. Documentation is off by default. Here `enabled: true` adds `/docs` and `/openapi.json`.

<<< @/../examples/main/declared-routes-test.te{te}

An ordinary route can use `app.docs` without a `routes` block too. The built-in [request playground](/en/sdk/std/app_playground/) is a separate feature. Consider who can access it when selecting the environment and bind address.

## A slow SSE subscriber

[`SseConnection`](/en/sdk/std/web/sse/) bounds its queue by frame count and bytes. When full, `send` returns `Backpressure`. For a progress indicator, retain the latest value and try again when space becomes available. An event log generally needs history so a subscriber can recover missed entries.

<<< @/../examples/sse-buffer-test.te{te}

`close()` lets the queue drain. `cancel()` discards it immediately. Register `app.stream` and return `connection.serverResponse(200)` on success. In tests use `dispatchStream`. See [WebSocket and subscriptions](/en/sdk/network/websocket/) for the client side.
