# Location and geofences

A “Locate me” button needs one fix. Turn-by-turn directions need updates while a route is open. A station reminder can use a single entry event. Each choice has different power and permission requirements.

## Show a pin

In a mobile app built from `main`, call [currentLocation](/en/sdk/api/std/system/location/#item-currentLocation) after a user action. Await the result in a task. Cancelling the task releases a pending request while the system service is working.

<<< @/../examples/main/location-fix.te{te}

[LocationFix](/en/sdk/api/std/system/location/#item-LocationFix) uses degrees for coordinates and metres for altitude and accuracy. Compare `timestampMs` with the current time. For a courier, a fix taken before the shift began might be too old. A circle showing uncertainty is more useful than a pin promising a precise street address.

## Follow a route

[LocationSession](/en/sdk/api/std/system/location/#item-LocationSession) processes incoming fixes. While active, `accept` checks coordinate bounds, finite altitude, accuracy values between 0 and 100,000 m and a nonzero timestamp. The app decides how old a fix can be.

[LocationProvider](/en/sdk/api/std/system/location/platform/#item-LocationProvider) also controls a source through `LocationProviderPort`. In this test from `main`, five functions stand in for the system. A second `stop` has nothing left to stop.

<<< @/../examples/main/monitor-location-test.te{te}

1. Request access. For `NotDetermined`, wait for the system decision. If denied, offer manual pin selection. In `main`, granting access alone leaves tracking off.
2. Call `start(false, 25.0)`. The second argument requests a movement threshold in metres, from 0 to 100,000. Background mode requires both adapter support and `AuthorizedAlways`.
3. Feed incoming measurements to `acceptFix`. Use `pause` and `resume` to control local processing. Call `stop` to shut down the underlying source.
4. On leaving the screen, call `close`. It stops tracking and returns the number of fences removed. In `main` copies of the provider share state. If the system refuses a stop, handle the error and retry `close` while the adapter is still available.

## Remind me at the station

[GeofenceManager](/en/sdk/api/std/system/location/#item-GeofenceManager) holds up to 20 circular regions with distinct IDs and radii of 100–1,000 m. A source reports a crossing. `cross` checks the requested direction, permission and whether it has already delivered this event.

<<< @/../examples/geofence-test.te{te}

A second entry report for the same zone returns an error. Each generation allows one entry and one exit per zone. For a new cycle, `restart` clears delivery history and returns the zones for registration. Background crossings require `AuthorizedAlways`.

Save definitions and obtain fresh system tokens on registration. On `main`, [restoreFences](/en/sdk/api/std/system/location/platform/#item-LocationProvider.restoreFences) validates the list up front. A system error during registration can still leave some zones updated. Reconcile `fences()` with your desired list.

## Choose a source

| Platform | Integration |
| --- | --- |
| [iOS](/en/sdk/api/std/system/location/ios/) and [macOS](/en/sdk/api/std/system/location/macos/) | Pass the adapter's `port()`, drain `events()` and check `monitoredRegions()`. Close the adapter after the provider. Monitoring depends on [support for circular regions](https://developer.apple.com/documentation/corelocation/cllocationmanager/ismonitoringavailable%28for%3A%29). |
| [Android](/en/sdk/api/std/system/location/android/) | `androidLastKnownLocation` reads a cached fix and may return `null`. Starting the port alone does not deliver new samples. OS geofencing requires the app to integrate a `PendingIntent`. |
| [Linux](/en/sdk/api/std/system/location/linux/) | `linuxLocationFix` requests a single GeoClue2 fix over D-Bus. Use `linuxFenceDistanceMeters` to check distance when data arrives. The port does not register OS fence monitors. |
| [Windows](/en/sdk/api/std/system/location/windows/) | Use `windowsLocationFix` for a single fix. The adapter has no continuous stream through `start`. Read fence reports with `poll()` on a thread with WinRT initialized. |

Linux and Windows single-fix timeouts are in milliseconds, from 100 to 600,000. Use the [support table](/en/sdk/api/std/system/location/platform/#item-locationProviderSupport) to plan the UI. Actual availability depends on hardware, service and permission.

## Android cache versus a new fix

On `main`, [androidRequestLocationPermission](/en/sdk/api/std/system/location/android/#item-androidRequestLocationPermission) accepts an existing approximate grant. When a prompt is required, the Activity requests both permissions together. Declare them in your manifest, choose an unused `requestId` from 0 to 65535 and wait for the system response on `Ok(false)`. Keep the app useful with approximate location. See [Android permission requests](https://developer.android.com/develop/sensors-and-location/location/permissions/runtime).

[androidLastKnownLocation](/en/sdk/api/std/system/location/android/#item-androidLastKnownLocation) reads the [LocationManager cache](https://developer.android.com/reference/android/location/LocationManager#getLastKnownLocation(java.lang.String)). On `main` the SDK compares timestamps and breaks ties in favour of smaller horizontal uncertainty.

| Result | Screen action |
| --- | --- |
| `Ok(fix)` | Check age and accuracy. Draw the pin if the measurement meets your needs. |
| `Ok(null)` | The cache is empty. Offer a fresh request or manual selection on the map. |
| `Err(reason)` | Check permission again, handle a possible service failure and keep manual input available. |

Reading this cache does not start sensors. For an explicit refresh, use `currentLocation` from the start of this chapter.
