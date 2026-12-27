# Embedded web pages

[WebView policy](/en/sdk/api/std/ui/webview/policy/) can test navigation and message delivery without starting a browser. The [Apple adapter](/en/sdk/api/std/ui/webview/apple/) exposes the native view, plain text and page loading, focus and messages.

## Match a message to the open page

Imagine a reader that navigates to a new page for each chapter. A message from the old chapter may arrive after navigation begins. Keep the generation returned by `begin` and pass it to `commit` with the actual URL after redirects.

<<< @/../examples/web-navigation-test.te{te}

The test uses a constant to stand in for the engine’s origin. In an application, take `mainFrame` and `securityOrigin` from the native web view. A page cannot establish its own origin by sending a string.

- Pass an origin such as `https://reader.example` to `webOrigin` without a path or trailing slash. Use `webOriginFromUrl` for a full URL.
- Messages are suspended between `begin` and `commit`. After `close`, create another policy if the page is needed again.
- Use `loadText` for plain text. It escapes markup. To receive messages, use `createMessaging` with a bounded queue and drain batches with `messages`.

## Release the view

Embedding via `attachAppleWebPreview` is an `unsafe` operation for native host authors. The parent view must remain valid during the call. Update the view size when layout changes and call `close` when removing it from the UI.
