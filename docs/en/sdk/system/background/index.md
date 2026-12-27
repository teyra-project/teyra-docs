# Background jobs and recovery

Suppose a catalogue refresh should wait for an unmetered connection. The app stores a job description, receives an OS wake-up and evaluates conditions before dispatch. You can test each step separately.

## Dispatch and retry

The [queue](/en/sdk/api/std/system/background/#item-backgroundScheduler) lives in memory. This test supplies a clock in milliseconds. The network blocks the job at 100. The job starts at 150 and fails. The first retry becomes eligible exactly at 60,150.

<<< @/../examples/background-retry-test.te{te}

- `dispatch` marks selected jobs as `Running` before returning them. A batch holds 1 to 16 jobs.
- `pendingCount` includes running jobs. Find an ID in `jobs()` to inspect one record.
- After doing the work, call `complete` or `failed` once per dispatched ID. Later retries wait two minutes, then three, up to the attempt budget.
- `intervalSeconds` uses **seconds**. Zero schedules a single run. A periodic interval starts at completion.

## Recovering from process termination

This test requires `main`. Its clock uses epoch milliseconds. Persist the JSON in a [file](/en/sdk/system/files/) or [database](/en/sdk/network/database/) before starting long work and again after recording the outcome.

<<< @/../examples/main/background-restart-test.te{te}

Recovery changes `Running` to `Pending` unless the deadline has passed. A job may already have changed data before the process stopped. Use a stable key for repeatable operations, such as the job ID plus a catalogue revision.

`restore` merges records by ID. On `main` duplicate IDs in the batch, invalid records, exceeding 256 total rows or overwriting a live run leave the old queue intact. Terminal records count toward the limit. Archive them and build the next queue from the remaining jobs.

## Host responsibilities

| Task | API |
| --- | --- |
| Check a schedule against OS capabilities | [backgroundPlatformRegistration](/en/sdk/api/std/system/background/platform/#item-backgroundPlatformRegistration) |
| Inspect parameters destined for the adapter | [backgroundPlatformPlan](/en/sdk/api/std/system/background/platform/#item-backgroundPlatformPlan) |
| Connect the supplied queue to installation and cancellation | [backgroundPlatformService](/en/sdk/api/std/system/background/platform/#item-backgroundPlatformService) on `main` |
| Register a callback with a native adapter | [backgroundNativeService](/en/sdk/api/std/system/background/native/#item-backgroundNativeService) |

On `main`, `validateSchedule` checks the job and queue before contacting the system. Successful registration means the adapter returned a token. The OS determines when to grant execution time. Recheck conditions on wake-up. If the host started a fresh process, load the saved queue first.

On Android the plan and native adapter have different roles. The portable plan requires at least 900 seconds for periodic jobs. The [native adapter](/en/sdk/api/std/system/background/android/) uses [AlarmManager](https://developer.android.com/reference/android/app/AlarmManager) with an [explicit PendingIntent](https://developer.android.com/reference/android/app/PendingIntent). Declare the receiver class in your app and specify its name in `AndroidBackgroundConfig`. For an action of the form `dev.teyra.background.<id>` pass only the ID to `androidBackgroundDelivered`. Callback registrations live in the process. Restore application context before handling a cold start.

Consider a [server-side queue](/en/sdk/runtime/jobs/) for work that must continue independently of the mobile device.
