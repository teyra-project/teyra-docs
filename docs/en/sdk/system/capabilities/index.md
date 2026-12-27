# Permissions and OS integrations

`std/system` · Capabilities, permissions, and providers vary by target.

Track capability availability, user permission, and operation completion separately. This example reads the capabilities of a location adapter for the chosen platform.

<<< @/../examples/permissions.te{te}

## Request permission from an action

Ask after a user action. Handle denial and restricted permission in the UI. Use `LocationProvider` with a matching system port to receive actual updates. Test lifecycle behavior on the host, including stopping updates in the background.
