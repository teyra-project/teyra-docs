# Server rooms

An SFU can distribute encoded video when receivers choose streams independently. To make a single audio recording, first decode each participant’s samples and then mix the tracks with an MCU.

## Forward a video packet

The room has two roles. The camera publishes SSRC 900 while the viewer expects SSRC 91 on track 3. Four test bytes let us check routing without decoding any video.

<<< @/../examples/rtc-room-test.te{te}

In [`RtcSfuEndpointBridge.forward`](/en/sdk/api/std/webrtc/sfu_endpoint/#item-RtcSfuEndpointBridge.forward) the `sent` field counts successful enqueues. Before `drain` one packet is queued and `deliveredMedia` is still zero. The `deliver` callback checks the packet and acknowledges processing. In an application it would hand bytes to a transport adapter. Acceptance by that adapter still tells us nothing about playback at the viewer.

- For separate quality streams from one source, use `publishLayer` and `selectLayer`. Each stream has its own SSRC.
- For spatial layers in a single stream, use `publishSvcLayer` and `selectSvcLayer`. Pass the layer index and keyframe flag to `forwardSvc`.
- To send directly, use [`RtcSfuRoom.plan`](/en/sdk/api/std/webrtc/server/sfu/#item-RtcSfuRoom.plan) and then [`sendRtcForwardPlan`](/en/sdk/api/std/webrtc/transport/#item-sendRtcForwardPlan). When using `RtcSfuRoom.forward` an extra `account` call would double the statistics.

## Retry only pending messages

**Main branch.** Storage temporarily declined the second message. The first was already acknowledged, so the retry expects the second one immediately.

<<< @/../examples/main/rtc-queue-test.te{te}

`Ok(false)` pauses processing normally. `Err` reports a reason. In both cases the [server queue](/en/sdk/api/std/webrtc/server/endpoint/) retains the current item. [`RtcPeerPump`](/en/sdk/api/std/webrtc/server/peer/) reads from a native session before invoking the handler. Save that message to a queue if retries are required.

**Types on main.** Cumulative SFU counters and aggregate `queuedBytes` across all participants use `i64`. `RtcServerEndpoint.close` and `RtcSfuEndpointBridge.close` return the total released byte count as `i64`. Preview 0.106.0-preview.6 uses `int` here. To migrate, let the result type be inferred and convert another variable with `i64(x)` before arithmetic. Individual packet sizes still use `int`.

## Mix two voices

Each mono block in this test has two samples. Guest gain is 128 out of 256. The guest adds 10 and 20 to the host’s 100 and 200. The last four bytes of the WAV file hold the result, following 44 header bytes.

<<< @/../examples/rtc-mix-test.te{te}

The [mixer](/en/sdk/api/std/webrtc/server/mcu/) holds one slot per participant. Submit all contributions for one interval index and call `mix` before feeding the next blocks. Missing participants contribute silence. When the queue is completely empty, `mix` returns `Ok(null)`. Monitor `clippedSamples`. If clipping is frequent, lower the gain before mixing.
