# Delivery rates and recovery

Encoder bitrate, bytes sent and bytes delivered answer different questions. Compare them over the same interval.

## Where half the traffic went

**Main branch.** At 1 Mbps a 20 ms burst can send 2500 bytes. Two 1250-byte packets consume the entire budget. One more byte becomes available at eight microseconds. A check at one microsecond leaves seven to wait.

<<< @/../examples/main/rtc-delivery-test.te{te}

| Stage | Observation |
| --- | --- |
| `admit` | Checked capacity and debited two packets. When `send` is false, retry admission after `waitUs`. |
| `recordSent` | Handed 2500 bytes to the transport. Record the actual bytes on successful transmission. |
| `window.record` | The receiver acknowledged a single 1250-byte packet with a latency of 1700 µs. |
| `window.recordDrop` | One of two packets was lost, a drop rate of 500,000 parts per million or 50%. |

The percentile is 1 ms. In the [histogram](/en/sdk/api/std/webrtc/diagnostics/#item-RtcLatencyHistogram.record) that means the interval from 1 ms inclusive to 2 ms exclusive. The mean uses raw microseconds. A window without a single delivery has no percentiles, so `finish` returns an error.

[`RtcPacer`](/en/sdk/api/std/webrtc/pacer/) keeps cumulative counters. `reset` refills its budget while retaining statistics. For an interval rate subtract two readings of `stats().sentBytes`. Waiting cannot make a packet larger than `capacityBytes()` fit. Reduce its size during [RTP packetization](/en/sdk/media/packets/).

## Adjust the rate

Send [REMB and TWCC reports](/en/sdk/media/packets/) to the [congestion controller](/en/sdk/api/std/webrtc/congestion/). Apply the resulting bitrate to the encoder and use `setBitrate` on the pacer. Skip `pacer.applyTwcc` for the same report to avoid updating the target twice.

The controller takes loss in parts per thousand. [`RtcNetworkSimulator`](/en/sdk/api/std/webrtc/diagnostics/#item-RtcNetworkSimulator.make) uses parts per million. For 2% loss use 20 and 20,000 respectively. The pacer and performance window use microseconds. The simulator and reconnect timer expect milliseconds.

## Leave the old transport closed

**Main branch.** A disconnect at 10 ms schedules the first retry for 110 ms. A second error at 20 ms leaves the deadline unchanged. Each callback must retain the generation for which it was registered.

<<< @/../examples/main/rtc-reconnect-test.te{te}

[`beginReconnect`](/en/sdk/api/std/webrtc/connection/#item-RtcConnectionSupervisor.beginReconnect) releases local channel reservations and returns a new generation. The application recreates the transport, registers channels and tags events with the new generation. Before sending on an open channel call `reservePayload`. When the transport frees space or declines the send, return the reservation through `releasePayload`.
