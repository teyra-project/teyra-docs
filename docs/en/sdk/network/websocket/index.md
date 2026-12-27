# WebSocket and subscriptions

[WebSocket](/en/sdk/std/net/websocket/) carries outgoing messages and incoming replies on one connection. For a feed of updates from an HTTP server, consider [Server-Sent Events](/en/sdk/std/net/event_source/).

## Connect and release resources

<<< @/../examples/websocket.te{te}

Subscribe to `received` before calling `startReceiving()`. The receive task completes on close or failure. To wait for a single event use `receive()` separately. Each connection allows one reader.

- `sendText` and `sendBinary` send text and bytes respectively.
- `close(code, reason)` starts the closing handshake. Await its result when acknowledgement matters.
- `abort()` stops the transport immediately. Here it also handles early exit on error.

Use the asynchronous client on 64-bit macOS, Linux and Windows. On iOS and Android (arm64 or x86-64), run it in the SDK host with the native transport. Pass a `Request` to `connectWebSocketAsync` to include GET headers. If the server rejects the upgrade, read the HTTP status from `WebSocketConnectError`.

## Route messages to events

[`messagePool`](/en/sdk/std/net/messages/#item-messagePool) lets you exercise the rules offline. The first message violates the schema, the second triggers two handlers and the third changes only the latest post.

<<< @/../examples/main/message-pool-test.te{te}

`on` selects an event by name. `when` tests a predicate before transforming the payload. All matching rules run by default. `firstMatch` stops at the first match even if decoding fails. Observe `unmatched` for unknown messages and `failed` for errors.

To use the same rules on the network, call `inbox.listen(socket.received)` and keep the unsubscribe function returned in `Ok`. When reconnecting, detach the old subscription and attach the same pool to the new source.

## One-way SSE feed

Create `EventSource.https` from a request, subscribe to `received` and call `startReceiving()`. Repeated starts share the same connection future. Create a new source to reconnect after `close()`. SSE provides the name and ID separately, so the pool does not look for them inside JSON.

## Test an incomplete frame

Use `FrameDecoder` for a custom transport. One read can contain part of a frame or several frames. Drain `next()` until it returns `null` and call `finish()` at the end of the stream.

<<< @/../examples/websocket-frame-test.te{te}

If a message spans multiple frames, feed data frames to `FragmentAssembler.accept` and handle Ping, Pong and Close control frames separately.
