# Dates, time, and durations

`std/time` · Native SDK targets.

`PlainDate` stores a civil date. An `Instant` is a point in time, a `Duration` is a span, and a `ZonedDateTime` pairs an instant with a time zone. Use `monotonicNanos` for deadlines and wall-clock time for timestamps.

<<< @/../examples/civil-time.te{te}

`PlainDate.addDays` advances the civil day. Handle ambiguous local values explicitly when converting into a time zone with clock transitions.

[std/time types and constants](/en/sdk/api/std/time/)
