# Calendar dates and instants

Use `PlainDate` for a birthday, `PlainTime` for a shop’s opening hour and `Instant` for a sent message. To display that message in another city, project the instant into a `ZonedDateTime`. To time a handler, subtract two `monotonicNanos()` readings. Wall-clock settings can change while the handler runs.

## The next calendar day

Validate input with `PlainDate.fromISO`. This program prints `2024-03-01`. The `addDays` operation takes care of month lengths.

<<< @/../examples/civil-time.te{te}

## Three boundary cases

Save this file and run `teyra test time-boundaries-test.te`. The first assertion matters for timers and the second for monthly reminders.

<<< @/../examples/time-boundaries-test.te{te}

* A normalized `Duration` always has a nonnegative fraction. To obtain a single signed number, read [totalNanoseconds](/en/sdk/api/std/time/#item-Duration.totalNanoseconds).
* [addMonths](/en/sdk/api/std/time/#item-PlainDate.addMonths) clamps to the last day of the target month. For a reminder on the 31st whenever possible, calculate each occurrence from the original date. Adding a month to February 29 gives March 29.
* `Instant.equals` compares instants. `ZonedDateTime.equals` also compares zone IDs. To retain a numeric offset read from a file, use [OffsetDateTime](/en/sdk/api/std/time/format/#item-OffsetDateTime).

## When clocks change

For a local appointment, keep the date, time and zone ID. Pass `Disambiguation.Reject` to [ZonedDateTime.fromLocal](/en/sdk/api/std/time/#item-ZonedDateTime.fromLocal) when a person must resolve skipped or repeated clock times. For an event that already happened, record `instant()`. Use `withZone` to show it to a guest in another city.

[TZif rules](/en/sdk/api/std/time/tz/) · [Locales and formatting](/en/sdk/system/localization/) · [All of std/time](/en/sdk/api/std/time/)
