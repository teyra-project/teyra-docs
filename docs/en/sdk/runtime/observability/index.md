# Logs, metrics and traces

A notes endpoint sometimes takes over a second. Start with a latency histogram. Open a trace to see how much time went into a database read. Use the trace ID to find log records for that particular request.

## Measure latency

The `route` label is shared by every request for the list. Use a route template here. A URL with a query string or a user ID creates a separate time series for every distinct value.

<<< @/../examples/metric-buckets-test.te{te}

Buckets are cumulative and include their upper bounds. A reading of 10 belongs to both buckets, 35 only to the second. The 120 ms request still contributes to `count` and `sum`. Subtract the last bucket count from `count` to find the number of requests over 100 ms.

## Log an event

The default threshold is `Info`. A call below that threshold returns `Ok(null)`. Here the sink discards output while the return value of `info` lets the test inspect the record.

<<< @/../examples/structured-logs-test.te{te}

Redaction matches field names case-insensitively. Defaults include `token` and `password`. Keep secrets out of free text and serialized JSON. The field filter does not parse their contents. Handle an `Err` from the sink separately.

## Time local operations

[`std/trace`](/en/sdk/api/std/trace/) tracks a tree of local spans. `inSpan` activates a span for the duration of the callback and finishes it on return. The short read therefore appears before the request in the completed records. With manual `enter`, manage the lifetime of the guard and finish the span itself.

<<< @/../examples/trace-tree-test.te{te}

## Follow a request across services

[`std/app_otel`](/en/sdk/api/std/app_otel/) supplies a [server](/en/sdk/network/server/) plugin. Here `dispatch` invokes the handler in process. The incoming header links the server span to its parent. The name contains the path without the query string.

<<< @/../examples/server-span-test.te{te}

`OtelDeps.fixed` gives tests a fixed clock and repeatable IDs. In an application use `OtelDeps.system().withExporter(…)`. The default export callback does nothing. A full `OtelMemoryExporter` drops new spans. Inspect `dropped()` even after `clear()`.

- Include `requestLogFields()` in logs inside a handler to search for records by trace and span ID.
- For an outbound `CurlClient` call use [`OtelClient.perform`](/en/sdk/api/std/app_otel_client/#item-OtelClient.perform). It runs synchronously.
- Register `metricsPlugin` at a chosen path for scraping or format a `snapshot()` through [`render`](/en/sdk/api/std/observability/prometheus/#item-render).

## Isolate nested work

**Main branch.** `clear()` hides the current trace in the nested scope. On return, the outer trace is visible again. Changing sampling preserves the [W3C random trace ID flag](https://www.w3.org/TR/trace-context-2/#random-trace-id-flag). In Preview 0.106.0-preview.6, `clear()` leaves the visible context unchanged and `withSampling` discards the second bit.

<<< @/../examples/main/trace-scope-test.te{te}

## Deliver queued data

Give [`OtlpExporter`](/en/sdk/api/std/observability/otlp/#item-OtlpExporter) a transport and a clock. Queue data within capacity and call `flush` explicitly. Allow time for retries. At shutdown, `shutdown` closes intake before it attempts to send the remaining data. Check the result before exiting the process.
