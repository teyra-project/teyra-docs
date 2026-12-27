# Streams, QUIC and HTTP/3

## Pick a unit of exchange

| Task | Module | Your code handles |
| --- | --- | --- |
| Transfer a byte stream with deadlines | [`std/net/stream`](/en/sdk/std/net/stream/) | Set chunk bounds and find message boundaries. One read and one write can overlap. |
| Look up host addresses | [`std/net/dns`](/en/sdk/std/net/dns/) | Select an address from the result and connect. |
| Preserve datagram boundaries | [`std/net/udp`](/en/sdk/std/net/udp/) | Supply numeric IPv4 addresses. On macOS and Linux bind to `127.0.0.1` or `0.0.0.0`. |
| Describe a header layout | [`std/net/packet`](/en/sdk/std/net/packet/) | Specify byte order and field alignment. For manual parsing see [buffers and cursors](/en/sdk/system/files/). |
| Multiplex independent streams | [`std/net/quic`](/en/sdk/std/net/quic/) | Deliver datagrams, advance timers and drain events. |

On `main`, describe a header with [`packet`](/en/sdk/std/net/packets/). In the example, a two-bit version and a six-bit channel occupy one byte, followed by a big-endian 16-bit length. [`packetLayout`](/en/sdk/std/net/packet/#item-packetLayout) computes the offsets and rejects channel `64` because it exceeds six bits.

## Check behavior offline

A bidirectional stream can receive a reply after its write side finishes. The second test shows how HTTP/3 redirect status 303 changes POST to GET and removes the body. A 307 preserves the method and body.

<<< @/../examples/transport-rules-test.te{te}

[`planH3Redirect`](/en/sdk/std/net/http3/types/#item-planH3Redirect) prepares a plan for inspection before sending. It rejects HTTPS to HTTP downgrades and accounts for the redirect count. Check the new destination before forwarding server-specific headers.

## Drive the transport

1. Before opening a native connection inspect dependencies with `quicProbe` and `h3Probe`. The state tests above run without these libraries.
2. Pass incoming packets to `receive` and send output from `nextDatagram` until it returns `null`. Call `handleExpiry` when `expiryNanos` is due even if no packets arrive.
3. For [HTTP/3](/en/sdk/std/net/http3/) start an exchange with `begin` and advance it with `pump`. The current client has one active exchange. [WebTransport](/en/sdk/std/net/webtransport/) provides sessions with bidirectional streams and datagrams. Review `allowedOrigins` when configuring the server. An empty list accepts any Origin.

## Protocol clients

[FTP](/en/sdk/std/net/ftp/) takes externally supplied control and data transports. `ftpSecureClientOptions` describes an already secured channel. For [SFTP](/en/sdk/std/net/ssh/) configure host key trust before `connectSsh`. With [LDAP](/en/sdk/std/net/ldap/), after a successful transport exchange check the actual operation status with `LdapResult.isSuccess()`.
