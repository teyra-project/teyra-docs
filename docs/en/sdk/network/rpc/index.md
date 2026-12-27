# JSON-RPC, GraphQL and gRPC

Start with the unit of work. A command has a method and parameters. A selection has fields and a cost. A message stream has direction, order and a memory budget. Each example tests one contract without opening a socket.

| Payload | Starting point |
| --- | --- |
| A JSON call or notification | [`JsonRpcDispatcher`](/en/sdk/api/std/rpc/jsonrpc/#item-JsonRpcDispatcher) |
| A selection of fields from a schema | [`executeBoundedGraphql`](/en/sdk/api/std/graphql/limits/#item-executeBoundedGraphql) |
| Typed messages | [Protobuf schema](/en/sdk/api/std/protobuf/schema/) and [gRPC call mapping](/en/sdk/api/std/grpc/unary_mapping/) |

## JSON-RPC and the missing response

The client invokes `ping` twice. Only the first request has an `id`. The second is a notification. Both reach the handler.

<<< @/../examples/rpc-requests-test.te{te}

Skip transmission when `dispatchText` returns an empty string. If you pass an already parsed request to `dispatch`, a missing reply appears as `null`. A literal `Json.Null()` remains a valid **successful result**. Use the asynchronous dispatcher for methods registered with `registerAsync`.

Integrate [`JsonRpcClient`](/en/sdk/api/std/rpc/jsonrpc/#item-JsonRpcClient) into your event loop at three points.

1. `beginUntil` passes text to the transport and remembers the call ID. Supply an absolute monotonic millisecond deadline. Zero disables timeouts.
2. Feed each complete response into `accept`. Batch responses can arrive out of order.
3. Call `expire(nowMillis)` from a timer. `cancel(id)` removes a pending call silently, while `close()` completes pending calls with `Closed`.

## GraphQL and request cost

A client can request the same title repeatedly under different names. Check the alias budget before execution and then read the field with a regular query.

<<< @/../examples/graphql-budget-test.te{te}

The outer `Err` rejects the entire request. For `Ok` inspect both data and `errors`. An individual field can fail alongside usable partial data.

- Reuse a checked document with [`executePreparedGraphql`](/en/sdk/api/std/graphql/limits/#item-executePreparedGraphql) under the same schema and budget.
- For an approved operation set, register each source document with [`GraphqlPersistedStore.put`](/en/sdk/api/std/graphql/limits/#item-GraphqlPersistedStore.put) and select `GraphqlPersistedMode.Required`. Even whitespace affects document IDs. The [SQLite](/en/sdk/api/std/graphql/persisted_sqlite/) and [Redis](/en/sdk/api/std/graphql/persisted_redis/) backends propagate read failures through `count`, while `size` returns zero.
- Batch data lookups within a request using [`loadGraphqlBatch`](/en/sdk/api/std/graphql/batch/#item-loadGraphqlBatch). For `[a, b, a]` the provider receives `[a, b]` and must preserve that order. The SDK restores the duplicate.
- For [subscriptions](/en/sdk/api/std/graphql/subscription/), verify initialization parameters before opening an event source. Release an individual subscription with `cancel` or the entire connection with `close`.

## Where a gRPC message ends

One transport read might contain a partial header or several messages. The example has two complete envelopes and room for one queued message. Test atomic refusal first and then consume the same buffer incrementally.

<<< @/../examples/grpc-stream-test.te{te}

`feedSomeAt` returns **the number of bytes admitted**. Add that value to the current offset. If it returns zero with nonempty input, drain a ready message through `next` before retrying. Avoid spinning without making progress. `finish` detects an incomplete prefix or body. Complete messages remain readable.

`bufferedWireBytes` counts the five-byte prefixes. `messageCount` stays at two after draining. The [single-envelope codec](/en/sdk/api/std/grpc/message_envelope/) limits payloads to 4 MiB. The [streaming decoder](/en/sdk/api/std/grpc/message_stream/) accepts at most 65,530 bytes per message.

| Direction | Client actions |
| --- | --- |
| One request and one reply | [`callUnaryDetailed`](/en/sdk/api/std/grpc/h2_unary_engine/#item-GrpcH2UnaryClient.callUnaryDetailed) preserves remote status separately from transport errors |
| One request and many replies | `openGrpcServerStream` followed by `next` until `Complete` |
| Many requests and one reply | `openGrpcClientStream` followed by `send` and `finish` |
| Both sides open | `openGrpcBidiStream` followed by independent `send` and `next` calls. You can still read after `halfClose` |

The [streaming client](/en/sdk/api/std/grpc/h2_stream_client/) expects an absolute deadline in monotonic **nanoseconds**. Check module availability on your target. For the bytes inside a message see [reading Protobuf fields](/en/sdk/system/files/).
