# Job queues and schedules

`std/schedule` determines when work is due. `std/jobs` stores jobs and leases them to workers. For a recurring report, enqueue one job per scheduled run, including the schedule ID and scheduled time in the idempotency key.

| Component | Time unit | Who executes work |
| --- | --- | --- |
| `CronSchedule` and `Scheduler` | Seconds | The application calls `tick` and handles the returned runs |
| `JobQueue` | Milliseconds | A worker claims jobs and acknowledges their outcome |
| `JobScheduler` | Milliseconds | An async poll loop calls the supplied handler |

## Handle overlapping runs

`* * * * *` means the start of each minute. In a six-field expression the first field specifies seconds. The report started at second 60 is still running. A second run queues and a third is skipped at the `maxQueue` limit. Calling `complete` returns the next run ready to execute.

<<< @/../examples/schedule-overlap-test.te{te}

Choose an explicit `TzZone`. By default, missing local times are skipped and repeated times select the first occurrence. Pass `CronTimePolicy` to `nextAfterWith` or `previousBeforeWith` to change those decisions. No match within the search horizon returns `Ok(null)`.

## Lease a job

Enqueuing with the same key finds the stored job. `claimAt(1000, 100)` reserves it for 100 ms. If the first worker goes silent and the lease expires, another worker gets a fresh token. A late acknowledgment from the first worker fails.

<<< @/../examples/job-lease-test.te{te}

Allow enough lease time for processing. If an external action succeeds and acknowledgment is lost, a worker may run the job again. Make the action itself idempotent. Use `nack` to report a failure. Once attempts run out, retrieve the job through `deadLetters`.

The [async worker](/en/sdk/api/std/jobs/scheduler/) maps `Ok` to acknowledgment and `Err` to retry or dead-letter handling. During shutdown await `stop()` before closing queue storage.

## Choose storage

- [Process memory](/en/sdk/api/std/jobs/) is useful for tests and work that needs no recovery after exit.
- [SQLite](/en/sdk/api/std/jobs/sqlite/) can reopen a queue at the same path. This example uses `:memory:` for the lifetime of a single connection.
- [Redis](/en/sdk/api/std/jobs/redis/) separates storage commands from the [client adapter](/en/sdk/api/std/jobs/redis_client/). Give independent queues distinct key prefixes.

A persistent queue and all its workers must compare timestamps on the same scale. Supply a consistent clock to `openJobQueue`. The `nowMs` argument to `enqueueAt` is the current time. To delay work, put `runAtMs` in the request.

## Prune past results

**Fixed on main.** Zero is a valid timestamp. In-memory and SQLite queues now handle jobs completed at time zero consistently with the Redis adapter. `prune` applies an inclusive cutoff only to terminal states.

<<< @/../examples/main/job-prune-test.te{te}

Deleting a job frees its idempotency key. Allow for producer retries when choosing the retention period.
