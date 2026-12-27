# Services and command delivery

Consider an indexing service. A failed worker needs a restart. Clients need a live endpoint. When a command changed data but the response was lost, a retry should recover the committed answer. Each concern has its own state.

| Question | State owner |
| --- | --- |
| Is the local child running? | [`Supervisor`](/en/sdk/api/std/service/#item-Supervisor) |
| Where is an instance of this version? | [`ServiceDiscovery`](/en/sdk/api/std/service/discovery/#item-ServiceDiscovery) |
| Has the instance passed its checks? | [`HealthMonitor`](/en/sdk/api/std/service/discovery/health/#item-HealthMonitor) |
| May we admit another call? | [`ServiceRuntime`](/en/sdk/api/std/service/runtime/#item-ServiceRuntime) |
| What was the outcome before the connection dropped? | [`DurableJournal`](/en/sdk/api/std/service/durable/#item-DurableJournal) |

## Driving the supervisor clock

Pass start and stop callbacks to `ChildSpec.make`. The first returns a handle and the second releases it. In this test the number 42 stands in for a real resource. The restart is due 10 ms after the failure is reported.

<<< @/../examples/service-restart-test.te{te}

Immediately after `reportFailure`, the old handle becomes unavailable. Schedule `tick` for the time returned by `nextDeadlineMs`. A null value means no restart is pending. `stop` cancels the pending restart for one child.

## Registration and health checks

Publish a new instance with expected revision zero through `ServiceDiscovery.publish`. Supply the returned revision when updating it so a stale write cannot overwrite a newer registration. `resolve` looks for an exact tenant, service and version match.

The application performs the network probe. `begin` issues tickets. Pass the matching ticket to `complete` with the observed result. After a revision change, a late reply from an older probe leaves the new record untouched.

**Main branch.** The registration expires at 50 ms. The probe has only 5 of its requested 10 ms available. Even a successful reply at expiry cannot restore the endpoint to service.

<<< @/../examples/main/service-health-test.te{te}

Before accepting work, call `admitUnix`, `admitPipe` or `admitMutualTls` with identity information verified by the transport. Once you obtain a [`ServiceLease`](/en/sdk/api/std/service/runtime/#item-ServiceLease), use `defer { lease.release(); }` to release it. During shutdown, `drain` prevents new admissions and `active` counts outstanding leases.

## The client lost a reply

A command reserves stock. To keep the test small, one byte represents the remaining quantity. Response byte 7 lets us verify that the client recovers exactly the committed result after reopening the journal.

<<< @/../examples/service-inbox-test.te{te}

1. `submitInbox` records the command. `Pending` means the work still needs to run.
2. `finishRequest` checks the original request, updates inventory and stores the reply in one transaction. `expectedRevision: 0` prevents overwriting an existing stock revision.
3. Reopen the same file and retry the same command. `submitInbox` returns `Succeeded` and the earlier bytes. Skip the business operation on replay.
4. `deadline` bounds processing and `retainUntil` defines how long the result is kept. After pruning, callers can no longer rely on that token.

For changes to arbitrary SQL tables use [`finishBusiness`](/en/sdk/api/std/service/durable/#item-DurableJournal.finishBusiness) and `DurableUnitOfWork`. The transaction covers only work in the same journal. To send a notification, commit an outbox event with the result. A separate worker reads `nextOutbox`, delivers the event and calls `acknowledgeOutbox` after confirmation. A retry is possible between delivery and confirmation, so the receiver needs a stable event ID.

[RPC contracts](/en/sdk/network/rpc/) · [Job queues](/en/sdk/runtime/jobs/) · [Database drivers](/en/sdk/network/database/)
