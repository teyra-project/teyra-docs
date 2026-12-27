# Telephony and SIP transport

SIP handles registration, call setup and session negotiation. Audio and video travel separately. You can test the signaling logic with message text, a byte array and a controlled clock.

## Frame a stream

**Main branch.** A TCP chunk can end inside a character or contain several messages. Keep one [`SipStreamFramer`](/en/sdk/api/std/sip/transport/#item-SipStreamFramer) per connection and feed it bytes in order. In this example “Ча” takes four UTF-8 bytes. The final byte arrives separately.

<<< @/../examples/main/sip-stream-test.te{te}

- `push` emits up to 64 complete messages per call. An empty array means more bytes are needed. `pending()` counts buffered bytes.
- The 1,024–131,072 byte buffer budget covers both the previous tail and the incoming chunk. You can split an oversized chunk. Close the connection on a format error to avoid losing message boundaries.
- The stream needs one `Content-Length` or its short form `l`. [RFC 3261 §20.14](https://www.rfc-editor.org/rfc/rfc3261.html#section-20.14) counts bytes. On main, [`serializeSipMessage`](/en/sdk/api/std/sip/core/#item-serializeSipMessage) recomputes this field from the UTF-8 body. The body limit is 32,768 bytes.

UDP uses datagram boundaries. `parseSipDatagram` accepts one complete packet. Use `SipUdpTransport.bind` and `receiveFrom` for a server, or `connect` and `send` for one peer. A timeout returns `Ok(null)`. [`RtcUdpSocket`](/en/sdk/api/std/rtc/udp/#item-RtcUdpSocket) supports macOS and Linux on x86_64 and arm64 with numeric IPv4 addresses and ports. Main corrects the port’s [network byte order](https://man7.org/linux/man-pages/man7/ip.7.html). Pass ordinary port numbers without swapping bytes.

## Schedule a request

Use a single monotonic millisecond clock. Create the transaction after sending the request. `tick` reports an action and an **absolute** next wake-up time. On `RetransmitRequest` send the same request again. `acknowledge` records an ACK that the application has already sent.

<<< @/../examples/sip-timer-test.te{te}

This is a bounded client timer model. On main the initial timeout is 64 × T1 with up to seven retries. A provisional INVITE response stops retransmission. Other requests switch to T2 on the next retry. The completion period after a final response or ACK is 32 seconds. The application schedules timers and sends messages.

## Handle a registration challenge

**Main branch.** Create a `SipRegistrar`, choose a Call-ID and build the first REGISTER with `request` and `null` as the last argument. Give `handleResponse` the reply and the same Call-ID, CSeq and Via branch. This test supplies a prepared reply.

<<< @/../examples/main/sip-register-test.te{te}

A retry uses a new CSeq and branch. [`retry`](/en/sdk/api/std/sip/transport/#item-SipRegistrar.retry) chooses `Authorization` for 401 or `Proxy-Authorization` for 407 as described in [RFC 3261 §22.3](https://www.rfc-editor.org/rfc/rfc3261.html#section-22.3). The method returns a message for the caller to send. The string `test` is a fixed fixture. In an application, store the password separately and use a fresh client nonce.

On Preview 0.106.0-preview.6, use the timer example. Use the corrected SDK on main for UTF-8 framing, interoperability with external UDP sockets and proxy retries.
