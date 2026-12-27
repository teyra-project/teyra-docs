# WebSocket and subscriptions

`std/net/websocket` · The Preview async client targets macOS, Linux, and Windows.

`connectWebSocketAsync` returns a client with send, receive, and close methods. Await `receive()` to read one event. For continuous reading, subscribe to `received` and call `startReceiving()`.

<<< @/../examples/websocket.te{te}

A connection supports a single reader. Choose either a `receive()` loop or the subscription flow. Close the connection when its scope ends. `close(code, reason)` performs the closing handshake, while `abort()` stops the transport immediately.

The Preview async factory reports unsupported transport on iOS and Android. For one-way events in a mobile app, consider `std/net/event_source` over HTTPS.
