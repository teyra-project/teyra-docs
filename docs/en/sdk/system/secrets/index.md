# Secrets and access control

An application receiving a token has three decisions to make. Hide its value in diagnostics, decide how long to keep it and enforce access checks before each protected action.

## Hide a token in diagnostics

[`SecretString`](/en/sdk/api/std/security/secrets/#item-SecretString) returns a fixed marker from `toString` and `toJson`. You can check length without exposing the text. Use `secretBytes` for binary data or `secret` for arbitrary values.

<<< @/../examples/masked-value-test.te{te}

`expose` gives the caller a copy. `zeroize` overwrites the wrapper’s own storage. The test’s string literal will still be in the program. Other copies, registers and dumps may retain the original data. [`withZeroizeOnDrop`](/en/sdk/api/std/security/zeroize/#item-withZeroizeOnDrop) runs cleanup when the supplied function returns.

## Choose where to keep keys

| Task | API | Considerations |
| --- | --- | --- |
| Replace a signing key with an overlap period | [`SecretKeyRing.rotate`](/en/sdk/api/std/security/secret/#item-SecretKeyRing.rotate) | Keys live in process memory. Call `prune` with a millisecond timestamp |
| Retrieve a system key | [`systemKey`](/en/sdk/api/std/security/keychain/#item-systemKey) | `protectionSupported` describes SDK support. Device access can still fail |
| Store an Android token | [`storeAndroidVaultToken`](/en/sdk/api/std/security/android_vault/#item-storeAndroidVaultToken) | Look up by service and account. Reads do not show a biometric prompt |
| Track an Android prompt | [`AndroidBiometricAttempt`](/en/sdk/api/std/security/android/#item-AndroidBiometricAttempt) | Check the request ID and Activity generation |

## Choose the access rule

Two rules match a single request. The first grants an editor read access to a draft. The second denies access to everyone. Observe how changing the evaluation method changes the decision.

<<< @/../examples/deny-policy-test.te{te}

- `evaluate` returns the first match. The first `ruleIndex` is zero.
- `evaluateDenyOverride` prioritizes a matching denial regardless of order.
- With no matching rule both methods deny access. Invalid input produces `Err`.

For exact principal, permission and resource tuples use [`permissionPolicy`](/en/sdk/api/std/security/permissions/#item-permissionPolicy). Enforce application checks before the operation. The camera, microphone and other OS resources have separate [system permissions](/en/sdk/system/capabilities/).
