# Bluetooth, NFC and peripherals

Imagine an app that finds sensors and displays the selected sensor's battery level. Check whether the target supports the protocol, obtain permission, then start scanning. Only the selected device needs a data session.

## List nearby devices once

[protocolSupported](/en/sdk/api/std/system/nearby/#item-protocolSupported) checks a combination of platform and protocol. Check device hardware and permission separately. Feed advertisements from your system source to `observe`. The test supplies its own advertisements, so it works with Bluetooth switched off.

<<< @/../examples/nearby-devices-test.te{te}

Devices are keyed by `id`. A second advertisement updates the signal level. A session holds up to 256 distinct devices. Stop the platform scan, call `stop` and take a snapshot with `results`. Call `restart` for another cycle. The `close` method drops the list.

## Read battery level over BLE

A GATT service groups characteristics. Each has a UUID and supported operations. Declare a battery level that supports reads and notifications. [bleGattSessionPlan](/en/sdk/api/std/system/nearby/platform/#item-bleGattSessionPlan) takes between 1 and 32 characteristics. This example for `main` substitutes a port that reports 82% battery.

<<< @/../examples/main/gatt-battery-test.te{te}

In an app, supply a [NearbyIoPort](/en/sdk/api/std/system/nearby/platform/#item-NearbyIoPort) implementation or use a platform session. Subscribing requests notifications from the driver. The adapter determines how these reach your application.

- `read(uuid, maximum)` takes a limit of 0 to 4096 bytes. The reply can be shorter. Check its length against the sensor format before indexing.
- `write` returns the actual number of bytes written. For a partial write, send the remainder. If the driver returns zero, break the loop and handle the lack of progress.
- On `main`, writes in a session share an 8 MiB budget. `transferred()` counts bytes written. The limit is checked before calling the port.
- `lost` disables further data exchange. On `main` call `close` even after losing connectivity. Retry closing if the driver fails. Wait for each port operation to finish before starting another on the same session.

If another driver moves the bytes, [peripheralConnection](/en/sdk/api/std/system/nearby/#item-peripheralConnection) can track a separate budget. Pass the block length and cancellation flag to `transfer`. The driver performs the wire or radio transfer.

## Read an NFC tag

`decodeNdefRecord` on `main` takes the format, type and payload of **one** record. Here `84` is the code for T, `2` is the length of the language code `en`, and the remaining bytes spell `Cat`.

<<< @/../examples/main/nfc-text-test.te{te}

When a record contains a link, decoding leaves the decision to open it to the app. Display the address and get consent before navigating. Use [ndefMessagePlan](/en/sdk/api/std/system/nearby/platform/#item-ndefMessagePlan) to prepare a message of 1 to 8 records.

## Configure serial and HID devices

Validate the settings first. `COM4` and `desk-panel` are example names. This test does not open a device or change an LED.

<<< @/../examples/device-plans-test.te{te}

Serial plans accept 300–4,000,000 baud, 5–8 data bits, 1 or 2 stop bits and parity of `none`, `even` or `odd`. Individual drivers may support fewer combinations. An HID output report requires an ID from 0 to 255 and 1–4096 bytes of data.

## Broadcast a BLE beacon on Windows

A beacon can carry a format version and a sequence number in two bytes. Manufacturer-specific data needs a company identifier assigned to your organization. Pass it separately from the payload. [Windows reserves the local name sections](https://learn.microsoft.com/en-us/uwp/api/windows.devices.bluetooth.advertisement.bluetoothleadvertisementpublisher?view=winrt-26100) for the system, so on `main` publishing a name with `windowsBleAdvertisementPublisherStart` returns `Err`.

<<< @/../examples/main/windows-ble-test.te{te}

The test uses deliberately invalid IDs and leaves the radio off. To transmit, run `startBeacon` with your own ID on a thread where [WinRT is initialized](/sdk/api/std/interop/winrt/#item-roInitialize). The [publisher](/sdk/api/std/system/nearby/windows/#item-windowsBleManufacturerStart) accepts 1–27 payload bytes. While the radio is pending, `active()` returns `false`. The task loop stops this beacon after three seconds. If the screen closes earlier, call `close()` before leaving WinRT. Repeated calls are safe.

To exchange data with a known device over [GATT](/sdk/api/std/system/nearby/windows/#item-windowsGattOpen), supply its 48-bit address and full service and characteristic UUIDs. On `main` the timeout of 100–60,000 ms applies separately to device lookup, each read and each write. The `transferred()` counter increases only on successful transfers. Subscriptions require a host event handler.

## Open a device

| Target | Starting points |
| --- | --- |
| [Shared Apple code](/en/sdk/api/std/system/nearby/apple/) | `appleBluetoothState`, `appleBleSession`, `appleBleAdvertisement` |
| [iOS](/en/sdk/api/std/system/nearby/ios/) | `iosNfcRead`, `iosNfcWrite`, `iosNfcCancel` |
| [Android](/en/sdk/api/std/system/nearby/android/) | `androidBleScanStart`, `androidBleScanStop`, `androidUsbOpen` |
| [macOS](/en/sdk/api/std/system/nearby/macos/) | `serialPorts`, `macSerialOpen`, `macHidOpen`, `macUsbOpen` |
| [Windows](/en/sdk/api/std/system/nearby/windows/) | `windowsGattOpen`, `windowsSerialOpen`, `windowsHidOpen` |
| [Linux](/en/sdk/api/std/system/nearby/linux/) | `linuxSerialOpen`, `linuxHidOpen`, `linuxUsbOpen` |

Handle each open result. Use [platform modules](/en/book/platforms/) to select a driver and [borrowing](/en/book/references/) to process buffers without transferring ownership.
