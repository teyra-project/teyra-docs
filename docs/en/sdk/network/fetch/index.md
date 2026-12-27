# HTTP and HTTPS requests

`std/net` · Shared API with target-specific transports.

Create a request with `Request.get` or `Request.json`. Use `fetchHttps` for HTTPS and `fetch` for HTTP. Handle transport errors and inspect the HTTP status separately.

<<< @/../examples/fetch.te{te}

## Transfer files

For a bounded binary body, use `ByteRequest` and `fetchBytesBoundedUntil`. Set a deadline and response-size limit. On a mobile host, test certificate trust and how requests settle through application lifecycle changes.
