# MQTT, AMQP and subscriptions

For sensors publishing readings to a topic start with [MQTT 3.1.1](/en/sdk/api/std/net/mqtt/). For queue consumers acknowledging deliveries use [AMQP 0-9-1](/en/sdk/api/std/net/amqp/). Both clients accept a caller-supplied transport, so you can exercise packet coding and session state without an external broker.

## Find packet boundaries

A TCP read can span packet boundaries. Feed accumulated bytes to the decoder. For `Complete` remove exactly `consumed` bytes. For `NeedMore` retain the entire remainder. `Invalid` signals a format or bounds error.

<<< @/../examples/broker-packets-test.te{te}

## Delivery and acknowledgements

| Operation | What success tells you |
| --- | --- |
| `MqttClient.publish` at QoS 0 | The packet was sent. The result is zero. |
| `MqttClient.publish` at QoS 1 | The broker sent PUBACK with the same ID. Redelivery is possible. |
| `AmqpClient.publish` | The data reached the transport. The client does not request publisher confirms. |
| `AmqpClient.ack` | The consumer sent an acknowledgement for the tag. `multiple` covers earlier tags too. |

MQTT queues incoming publications while waiting for replies. Check `queuedCount` and `queuedBytes` to track pending work. Call `close` after `disconnect` to release the transport. For AMQP call `closeTransport` after `close`.

## Schedule connection service

Supply monotonic time in **nanoseconds**. `keepaliveWaitMillis` and `heartbeatWaitMillis` return a delay in **milliseconds**. Bound your event wait by that delay and read the clock again. AMQP returns `2147483647` when heartbeats are disabled.

On **main**, with a one-second MQTT interval and a PINGREQ sent at 1 s, the client waits for PINGRESP until 2.5 s. At 2 s the remaining wait is 500 ms. An intervening publish cannot postpone that deadline. On Preview, rate-limit repeated polls while awaiting the response.

## Recover a subscription

For [Centrifugo](/en/sdk/api/std/net/centrifugo/) use `subscribeChannel` for multiple channels. Save the epoch and offset of the last processed publication. Check the server reply from `subscribeFromPosition` on recovery. If history is no longer available, reload the current application state before resuming.
