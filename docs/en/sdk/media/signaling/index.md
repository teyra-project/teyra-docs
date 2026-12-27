# Connection negotiation

Before sending media, devices exchange an offer, an answer and network candidates for ICE. This requires a signaling channel. An application may already have one, such as a [WebSocket](/en/sdk/network/websocket/). The SDK also has [POST and SSE helpers](/en/sdk/api/std/webrtc/signaling/).

## Deduplicate candidates

Both messages carry the same address under different sequence numbers. Deliver the address once. The duplicate advances the cursor to 2, so retain `delivery.state` even when `deliver == false`.

<<< @/../examples/rtc-signaling-test.te{te}

The lifetime is half-open. This message is valid at 10 ms and expires at 100 ms. `issuedAtMs` and `expiresAtMs` are `int` values. Choose a common session-relative time origin. Unix milliseconds exceed this type. For SSE pass the current time to `decodeSignalEvent`.

## Choose a layer

| Task | Module |
| --- | --- |
| Encode messages and reject duplicates in a custom protocol | [`std/webrtc/signaling`](/en/sdk/api/std/webrtc/signaling/) |
| Resolve simultaneous offers, network handoffs and expiry | [`std/webrtc/signaling_session`](/en/sdk/api/std/webrtc/signaling_session/) |
| Open a native data channel or media track | [`std/rtc/session`](/en/sdk/api/std/rtc/session/) |

`RtcSignalSession` runs negotiation on its owner thread. When peers offer simultaneously, `Caller` keeps its proposal and `Callee` accepts the incoming offer. Match each answer to the offer generation. Track the transport epoch separately after a network change. In `RelayOnly` mode TURN expiry uses **seconds**.

## Open a data channel

The built-in [`RtcSession`](/en/sdk/api/std/rtc/session/#item-RtcSession) path uses [libdatachannel](/en/sdk/api/std/rtc/libdatachannel/). Check engine availability on the [selected target](/en/sdk/api/std/rtc/native_artifact/). The [profile matrix](/en/sdk/api/std/webrtc/engine/matrix/) describes SDK configuration.

1. Create `Offerer` and `Answerer` with the same session ID. On the first side create a channel and call `beginOffer`.
2. Drive `poll` on the owner thread until `gatheringComplete`. Pass `takeOffer` to the second side through your signaling channel.
3. Call `acceptSignal` on the second side, wait for gathering to complete, and return `takeAnswer` to the first side. This profile carries ICE candidates in SDP. It rejects separate `Candidate` messages.
4. Keep polling both sides. Check `isDataChannelOpen` before sending. Handle backpressure from `trySendData`. An empty `receiveMessage` does not indicate disconnection.
5. To finish, send `makeHangup` to the peer and call `close` locally. For transient failures see the [reconnection example](/en/sdk/media/delivery/).
