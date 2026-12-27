# Sensors and reading streams

To display tilt or update a step counter, open a [sensor stream](/en/sdk/api/std/ui/sensors/) once for the screen’s lifetime. The SDK uses iOS and Android adapters for these readings. Actual availability depends on hardware and permissions. Other targets return `Ok(false)` from `isAvailable` for these streams.

## Observe acceleration

The stream starts idle. Subscribe to `samples` before calling `start`. Detach the handler if opening fails. On success, keep the returned function and call it in the same [model scope](/en/sdk/state/scopes/) when the screen closes.

<<< @/../examples/watch-motion.te{te}

The accelerometer reports `sample.y` in units of `g`. Multiply it by `9.80665` to get acceleration along this axis in m/s². For example, `0.5` corresponds to about 4.90 m/s². In `main`, [`unitFor(SensorKind.Accelerometer)`](/en/sdk/api/std/ui/sensor_policy/#item-unitFor) returns `SensorUnit.StandardGravity`. In Preview 6 it incorrectly reports m/s². Apply the conversion only to a standalone accelerometer stream. The `gravity`, `acceleration` and `accelerationIncludingGravity` vectors from `deviceMotion()` already use m/s².

Use the `data` signal to show the latest value and the `samples` event to process individual readings. A running source reports failures through `errors`. Failures while notifying subscribers are available separately through `notificationErrors`.

| Task | Source | Unit |
| --- | --- | --- |
| Measure acceleration along each axis | `accelerometer()` | `g` |
| Measure rotation rate | `gyroscope()` | rad/s |
| Observe the magnetic field | `magnetometer()` | µT |
| Read pressure | `barometer()` | hPa |
| Measure ambient light | `lightSensor()` | lux |
| Show a step counter | `pedometer()` | steps |
| Derive orientation | `deviceMotion()` | Mixed. Use `gravity` for orientation. |

## Test without hardware

Pass your own feed to `createStream`. It always returns `Read.Pending`, so the test can count opens and closes without waiting for a physical event. A valid interval change restarts an active source. An invalid interval leaves it running unchanged.

<<< @/../examples/stream-lifecycle-test.te{te}

## Bound the queue

A high-rate adapter can retain just the latest reading. `sensor_policy` provides a separate queue model for the adapter author to apply. `normalizeRate(16)` computes a 20 ms interval and a nominal 50 Hz. Delivery frequency depends on the sensor and scheduler.

<<< @/../examples/sensor-rate-test.te{te}

A device clock can reset while paused. `resume` clears the timestamp boundary, so the final check accepts `1.0` after larger timestamps.

[Stream lifecycle](/en/sdk/api/std/ui/resources/) · [Queue policy](/en/sdk/api/std/ui/sensor_policy/) · [Orientation](/en/sdk/api/std/ui/orientation/)
