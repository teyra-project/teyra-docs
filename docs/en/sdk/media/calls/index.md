# Calls on multiple devices

A user answers a call on a laptop. The phone should stop ringing even if the invitation arrived twice. The server chooses the first answer and delivers the state change to the remaining devices. The client presents or dismisses the call and connects media.

## Choose one device

The [coordinator](/en/sdk/api/std/calls/multi_device/) holds registrations, calls and an outbox in memory. Each registration has a token generation. Use the generation confirmed by the server when handling device requests.

<<< @/../examples/calls-answer-test.te{te}

`pendingDeliveries` leaves messages queued. The example uses `ack` to represent completed delivery to the phone. In a sender, call it after the selected transport confirms delivery. Another answer from the laptop returns `Replay`. A competing answer from the phone yields `AlreadyAnswered`.

**Main branch.** The coordinator retires obsolete `Ring` messages once a decision is made. When the new messages do not fit the 1024-entry queue, the operation fails. Failed fan-out preserves the call state and sequence cursor. Drain some pending deliveries and retry.

## Stop ringing on time

**Main branch.** The same deadline has two roles. Once it arrives, a normal invitation is invalid and `Expired` becomes applicable. An event with a different identity or deadline cannot end this invitation.

<<< @/../examples/main/calls-expiry-test.te{te}

`applyInvitationPayload` returns the next state and an action. Keep `transition.state` and execute `transition.action` once. The client also needs a local timer to call [`expire`](/en/sdk/api/std/calls/lifecycle/#item-CallLifecycle.expire) if the server becomes unreachable.

## Record the decision in SQLite

Use [`std/calls/arbitration`](/en/sdk/api/std/calls/arbitration/) when the answer must survive a restart. This test opens an in-memory database. For persistence pass a file path. Take the device ID for `claimCallAnswer` from an authenticated session.

<<< @/../examples/calls-claim-test.te{te}

This layer stores only the decision. Your service still needs device addresses and an outbox to send notifications. When multiple handlers share responsibility, use a single authority to choose the first answer.

## Connect the model to the platform

1. Create a [`CallController`](/en/sdk/api/std/calls/core/) inside a [reactivity scope](/en/sdk/state/reactivity/). Use `subscribe` for view updates. The adapter receives requests for work from `commands()`.
2. Replace the default permissions, SDK level and routes from [`CallLifecycleConfig.make`](/en/sdk/api/std/calls/lifecycle/#item-CallLifecycleConfig.make) with actual device information. Arrange serialized event processing on the owner executor. Passing an `executorId` alone does not switch threads.
3. Pass pushes to `receivePush` and local actions to `answer`, `decline` and `end`. On iOS finish PushKit delivery and the CallKit report separately. After Android process restart use [`restore`](/en/sdk/api/std/calls/android/service/#item-AndroidCallService.restore) with a fresh generation.
4. Check [`callMediaCapabilities`](/en/sdk/api/std/calls/media/#item-callMediaCapabilities). After obtaining microphone permission open `openCallMedia`. To change audio routes make a request and then read the observed output through `status`. Submit `mediaConnected` after the transport confirms the connection.
5. On exit, stop media and close `CallLifecycle`. Its owner also closes the [controller](/en/sdk/api/std/calls/core/#item-CallController.close).

To test negotiation independently of platform UI, start with [session descriptions](/en/sdk/media/signaling/). For audio processing see [PCM windows and mute changes](/en/sdk/media/voice/).
