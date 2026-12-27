# RTP and RTCP packets

A video frame often outgrows a network packet. Split it according to its format and serialize each [RTP packet](/en/sdk/api/std/rtc/rtp_packet/#item-RtcRtpPacket) with its header and payload.

## Send one frame in two packets

Here 1,400 test bytes stand in for the encoder output. The test checks splitting and assembly. To play the result, use a [real VP8 frame](/en/sdk/media/codecs/).

<<< @/../examples/rtp-video-test.te{te}

The second sequence number is zero because the first was 65,535. Both parts carry the same timestamp. Of each packet’s 1,200 bytes, the RTP header consumes 12 and the VP8 descriptor takes one. The first packet can carry up to 1,187 frame bytes.

Keep an assembler per stream. `Ok(null)` means the frame is incomplete. After a sequence error, discard partial data before decoding. Other formats have [H.264](/en/sdk/api/std/rtc/h264_frame/) and [AV1](/en/sdk/api/std/rtc/av1_frame/) packetizers. H.264 takes a list of NAL units that `splitRtcH264AnnexB` can extract.

## Measure loss

RTCP reports delivery information. TWCC reference time uses 64 ms ticks and packet arrivals use microseconds. The reference tick is one in this example. The local `arrival` helper treats zero as a missing packet.

<<< @/../examples/rtcp-loss-test.te{te}

One packet in four was lost. [`rtcFeedbackLossPermille`](/en/sdk/api/std/rtc/rtcp_feedback/#item-rtcFeedbackLossPermille) returns 250 per thousand, or 25%. A REMB report carries an estimated bitrate in bits per second. The [congestion controller](/en/sdk/api/std/webrtc/congestion/) decides how to apply or smooth that estimate.
