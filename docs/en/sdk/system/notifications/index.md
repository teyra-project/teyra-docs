# Local notifications

A timer needs two identifiers. The string `"break"` selects the reminder. The `generation` number distinguishes a new edit from an earlier run.

## Replacing a pending reminder

<<< @/../examples/notifications-test.te{te}

The [scheduler](/en/sdk/api/std/notifications/schedule/#item-notificationScheduler) tracks requests in memory. The `schedule` method validates a request and returns its generation. A call to `complete` has three possible outcomes.

| Result | Meaning |
| --- | --- |
| `Ok(true)` | The current generation completed |
| `Ok(false)` | This ID no longer exists |
| `Err` | This includes a stale generation. A newer request stays pending |

The test displays no banner. To survive a restart, persist the request and restore the schedule at launch.

## Delivery time

On `main` you can inspect a [transport plan](/en/sdk/api/std/notifications/actions/#item-notificationTransportPlan) for another OS from your development machine. Supply Unix time in milliseconds and the interval in seconds.

<<< @/../examples/main/notifications-plan-test.te{te}

Android uses `triggerAtMillis` as the absolute [RTC_WAKEUP](https://developer.android.com/reference/android/app/AlarmManager#RTC_WAKEUP) time. Apple uses the relative `delaySeconds` field. The optional `expiresAtMillis` sets the validity boundary. Planning rejects delivery at or after expiration.

| Transport on main | Immediate | Interval | Host requirements |
| --- | --- | --- | --- |
| macOS and iOS | Yes | Once | App bundle, UserNotifications permission and action categories |
| Android | Yes | Once | Channel, Java host classes and receiver. If exact alarms are unavailable, the OS chooses a time within its available window |
| Windows | Yes | App-managed | A registered AppUserModelID |
| Linux | Yes | App-managed | Session bus and notification service |

Resolve a calendar request or repeat into the next occurrence in the relevant [time zone](/en/sdk/system/time/). For an immediate-only transport, wait in the application and submit a request with `notificationImmediateTrigger()`. Preview 6 has known scheduling errors on this path.

## Installing an app host

[Platform support](/en/sdk/api/std/notifications/platform/#item-notificationPlatformSupport) describes adapter capabilities. [Availability](/en/sdk/api/std/notifications/native/#item-notificationNativeAvailability) checks the current host. Check user authorization separately before displaying an alert.

<<< @/../examples/notifications-host.te{te}

Keep `Reminders` for the lifetime of the app. Pass the request and current Unix time in milliseconds to `bridge.show`. The token acknowledges submission. Call `bridge.withdraw("break")` to remove one banner. The example closes the bridge to attempt withdrawal of its notifications, then releases the host.

- On Apple platforms, observe operations and responses on the [UserNotifications adapter](/en/sdk/api/std/notifications/native/macos/#item-MacNativeNotificationAdapter.operations).
- On Linux, `default` is reserved for opening the app. [`pump`](/en/sdk/api/std/notifications/native/linux/#item-LinuxNativeNotificationAdapter.pump) drains actions and close reasons. See the [notification protocol](https://specifications.freedesktop.org/notification-spec/latest/protocol.html).
- On Windows, use and close the adapter on its installing thread. It keeps the original object for [`Hide`](https://learn.microsoft.com/en-us/uwp/api/windows.ui.notifications.toastnotifier.hide). Operations after close fail.

For server delivery see [Push and the outbox](/en/sdk/network/push/).
