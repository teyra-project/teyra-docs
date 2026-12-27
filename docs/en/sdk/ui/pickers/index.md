# Date and time pickers

**On `main`.** For an arrival date use [`PlainDate`](/en/sdk/api/std/time/#item-PlainDate). For local opening hours choose `PlainTime`. For a reminder that should fire at a particular moment, keep an `Instant` and a zone. See [date and time](/en/sdk/system/time/).

## Limit a booking window

Create [`datePickerState`](/en/sdk/api/std/ui/kit/date_picker/#item-datePickerState) once per form. Pass it to `DatePicker` and read selection from `calendar.value`. Both `minimum` and `maximum` are inclusive. The example allows February 28, March 1 and the leap day in between.

<<< @/../examples/main/booking-date-test.te{te}

Save as `booking-test.te` and run `teyra test booking-test.te`. Selecting the same date twice returns `Ok(false)`. An out-of-range date yields `Err`. Use `clear()` to remove the selection. To change languages call [`localized`](/en/sdk/api/std/ui/kit/date_picker/#item-DatePickerState.localized). It preserves selection and calendar position.

## Preserve the original time

A booking stores 10:17:23. With five-minute increments, minute 17 must still be available. In the second test, confirming the same position keeps the time intact. Changing the hour to 11 clears seconds. The argument to `choose` is a wheel index.

## Handle clock changes

[`dateTimePickerState`](/en/sdk/api/std/ui/kit/date_picker/#item-dateTimePickerState) retains the original instant until an edit. After a change, call [`instant()`](/en/sdk/api/std/ui/kit/date_picker/#item-DateTimePickerState.instant). A skipped local time yields `DATE_TIME_GAP`. Ask for a different time. When an hour occurs twice, the `afterMillis` overload helps select the later occurrence. Check the resulting instant against booking constraints separately.

[`DatePicker.build`](/en/sdk/api/std/ui/kit/date_picker/#item-DatePicker.build) reports construction failures. Start there when debugging an empty calendar.
