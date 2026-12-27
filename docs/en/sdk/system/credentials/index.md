# Credential stores and device sign-in

Consider an editor with multiple profiles. At launch it looks for a saved token. Opening a private project requires user presence. Signing in from a new device involves a separate exchange with a server. Each task has a different API.

## Store a token

| Task | API | Lifetime |
| --- | --- | --- |
| Save an existing string | [saveCredentialText](/en/sdk/api/std/system/credentials/text_store/#item-saveCredentialText) | The service and account form the record key. Application copies of the text remain in memory. |
| Read a string | [loadCredentialText](/en/sdk/api/std/system/credentials/text_store/#item-loadCredentialText) | `Ok(null)` means the entry is absent. Report a store failure on `Err`. |
| Work with bytes | [CredentialManager](/en/sdk/api/std/system/credentials/#item-credentialManager) | `save` takes ownership. Call `destroy` on the result of `load` after the last read. |
| Mask a value in logs | [SecretString](/en/sdk/system/secrets/) | The wrapper masks the text during formatting. |

Use a stable service name and a separate account ID. At sign-out remove that account’s entry with `removeCredentialText`. Apple devices use Keychain, Windows uses Credential Manager and Linux uses Secret Service. Android text storage requires an Activity context. The host installs it through `installAndroidCredentialScope`.

## Request confirmation

The test handler returns the code for choosing another sign-in method. By default the application sees cancellation. Opting into fallback lets the app present another step.

<<< @/../examples/auth-outcome-test.te{te}

Only `SystemAuthOutcome.Success` indicates successful verification. `Ok` can also contain denial, cancellation or lockout. For multiple attempts, create a [systemAuthSession](/en/sdk/api/std/system/credentials/platform/#item-systemAuthSession) with a limit of 1 to 5. On `main` cancellation and lockout end evaluation. If the user closes the window, `close()` prevents late replies from changing the outcome.

On Android use [beginAndroidSystemAuth](/en/sdk/api/std/system/credentials/android/#item-beginAndroidSystemAuth) with a request ID and Activity generation. Linux requires a custom verification backend.

## Sign in with a passkey

[PasskeySession](/en/sdk/api/std/system/credentials/#item-passkeySession) tracks a single local request. In the test the server allowed credential `b2Fr` and the response identifies `ZWxt`. On `main` this takes the request to `Failed`. Use the same millisecond clock throughout, starting at session creation.

<<< @/../examples/main/passkey-lifecycle-test.te{te}

The test uses fixed values. In an application the server issues a fresh challenge and [PasskeyCeremony](/en/sdk/api/std/system/credentials/platform/#item-passkeyCeremony) links it to the system prompt. `Completed` describes the local step. Before issuing a server session, pass the original response data to the server for [WebAuthn verification](https://www.w3.org/TR/webauthn-2/#sctn-verifying-assertion). A credential ID alone is insufficient.

| Platform | Requirements |
| --- | --- |
| [macOS and iOS](/en/sdk/api/std/system/credentials/apple/) | A live presentation window. Read `applePasskeyLastResult` before `applePasskeyClose`. |
| [Windows](/en/sdk/api/std/system/credentials/windows/) | A foreground window. For registration provide a stable user ID of 1 to 64 bytes. |
| [Android](/en/sdk/api/std/system/credentials/android/) | Provide a host-side Credential Manager adapter. |
| [Linux](/en/sdk/api/std/system/credentials/linux/) | Supply an external FIDO2 adapter. |
