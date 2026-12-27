# Permissions and OS integrations

A “Choose photo” button may work with access to selected photos. Listing every album may require a broader grant. Decide which operation the user wants to perform before checking what the device allows.

## Platform support

Each module exposes its own capability queries. For [location](/en/sdk/api/std/system/location/platform/#item-locationProviderSupport), pass a target name such as `"ios"`. The table helps you choose an adapter. It neither requests permission nor reads coordinates.

<<< @/../examples/permissions.te{te}

The [platform matrix](/en/sdk/api/std/system/matrix/) compares build targets. At runtime, also check that the host, hardware and libraries are ready. An adapter can fail even on a supported target.

## Interpreting a limited grant

The internal [status type](/en/sdk/api/std/system/internal/core/#item-CapabilityStatus) lets you test a decision without a device. This example first considers the entire library, then just the selected photos. A real adapter must establish access to those resources before setting `limitedPermissionSufficient`.

<<< @/../examples/capability-level-test.te{te}

| State | Application action |
| --- | --- |
| `NotRequested` | Explain the need and prompt in response to a user action |
| `Granted` or sufficient `Limited` | Perform the operation and handle its actual result |
| `Denied` or `Restricted` | Offer an available alternative such as manual entry |
| `Revoked` | Stop dependent work and read the status again before retrying |
| `Unknown` | Keep the UI pending until the provider responds |
| `NotApplicable` | Check the module contract. A system prompt may be unavailable on this target |

## Screen state on main

The [permission registry](/en/sdk/api/std/system/permissions/#item-scopedPermissions) holds the latest known status. Calling `registry.set` updates only that registry. The test uses it to simulate a host response. In an app, update the record from the OS reply and when returning from system settings.

<<< @/../examples/main/permission-state-test.te{te}

[permissionSignal](/en/sdk/api/std/system/permissions/#item-permissionSignal) creates a read-only signal in a specific [scope](/en/sdk/state/scopes/). Reading via `scoped` selects the same session. Disposing the scope removes the registry subscription. A duplicate update while subscribed returns `false`.

## Leaving the screen before the reply

On `main`, inspect `currentPermission` and call [requestPermission](/en/sdk/api/std/system/permissions/#item-requestPermission) on user action. Set up screen state first. The callback can run before the token is returned. Leaving the screen can cancel interest in the result even if the system prompt stays visible.

<<< @/../examples/main/permission-prompt-test.te{te}

The test saves the resolver, cancels the request and then reports success. The closed screen receives no callback. Cancel with the entire `u64` token even on platforms that use a shorter request code internally.

Mobile prompts may be unavailable on desktop. Handle both [host](/en/sdk/api/std/system/host/mobile/) failures and errors opening the resource itself.

## Record a device check

[std/system/gallery/conformance](/en/sdk/api/std/system/gallery/conformance/) distinguishes passes, failures and skips. This example supplies the outcomes manually. Even with zero failures, the skipped camera check remains visible.

<<< @/../examples/host-checks-test.te{te}

Use the [platform runner](/en/sdk/api/std/system/gallery/platform/) for demonstrations with real windows. For browsing photos and videos, see the [media library](/en/sdk/api/std/system/media_library/).
