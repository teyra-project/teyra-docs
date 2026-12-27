# Sign-in and sessions

A notes service receives a request for a private list. Choose the check based on the credential the client presented. Use [application policy](/en/sdk/system/secrets/) to decide access to each note.

| Client supplied | What to verify | Time units |
| --- | --- | --- |
| Password | `verifyPassword` with the stored record | Costs are part of the record |
| Authorization code | State, issuer, redirect URI and PKCE | Token lifetime in seconds |
| JWT | `JwtVerifier.verify` with service policy | Unix seconds |
| One-time code | `verifyTotpWithClockAndReplay` | Unix milliseconds |
| Session ID | `SessionStore.get` or `touch` | Nanoseconds on one time scale |

## Turn a password into a database record

This test needs OpenSSL with scrypt support. `hashPassword` generates a salt and `encode` packages the scheme, costs, salt and derived value. Store that string. On the next sign-in `verifyPassword` recovers the parameters from it.

<<< @/../examples/providers/password-record-test.te{te}

`Ok(false)` indicates a mismatch. Handle encoding and provider errors through `Err`. If `needsRehash` is true after successful authentication, create a record under the current policy and replace the old one. [Argon2id](/en/sdk/api/std/auth/password/#item-argon2idPolicy) requires a provider that implements it. Compare memory and time costs with your deployment constraints and [RFC 9106](https://www.rfc-editor.org/rfc/rfc9106.html#section-4).

## Sign in with an external provider

For one sign-in the client generates a random state and a PKCE pair. The challenge goes into the URL. Keep the verifier on the client for the code exchange. The test simulates the provider callback without network access.

<<< @/../examples/oauth-callback-test.te{te}

`parseAuthorizationRedirect` extracts parameters. `validateAuthorizationResponse` binds them to the expected sign-in. Pass the code to [`exchangeAuthorizationCode`](/en/sdk/api/std/auth/oauth2/#item-exchangeAuthorizationCode) only after these checks. Tie state to a specific attempt and discard it after use. See [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html#section-2.1) for PKCE and redirect URI requirements.

For OpenID Connect, call [`fetchDiscovery`](/en/sdk/api/std/auth/oidc/#item-fetchDiscovery) for a trusted provider, check the issuer and fetch its JWKS. `storeJwksCache` returns a **new** snapshot. Supply it to `verifyIdTokenWithCache` along with the verifier, time and client expectations. The application refreshes stale snapshots.

## Verify a signed token

Teyra’s `decode` checks the signature. For service access use `verify`, which also enforces expiration and your configured claim checks. Configure algorithms and keys at the receiving service. See [JWT best practices](https://www.rfc-editor.org/rfc/rfc8725.html#section-3.1).

<<< @/../examples/jwt-expiry-test.te{te}

There is one token and one key. Verification succeeds at second 119. On reaching [`exp`](https://www.rfc-editor.org/rfc/rfc7519.html#section-4.1.4), the token expires even though its signature remains valid. This test generates an ephemeral key. When issuance and verification happen at different times, the verifier needs the same trusted key.

## Prevent reuse of a one-time code

With 30-second steps, 90,000 ms maps to counter 3. The test submits a correct string twice. The [second verification](/en/sdk/api/std/security/otp/#item-verifyTotpWithClockAndReplay) recognizes the code but returns `valid = false`.

<<< @/../examples/totp-window-test.te{te}

Keep counter history across requests and isolate it per credential. Across processes, implement `OtpReplayGuard` with a shared atomic record of used steps. The built-in cache is limited by its capacity and process lifetime. See [TOTP single-use requirements](https://www.rfc-editor.org/rfc/rfc6238.html#section-5.2).

## Rotate a session identifier

This test deliberately uses intervals of a few nanoseconds. `get` reads the record. `touch` refreshes last activity. `rotate` issues a new identifier and preserves the absolute deadline.

<<< @/../examples/session-rotation-test.te{te}

For signed cookies with server-side revocation use `createSigned`, `openSigned` and `rotateSigned`. On sign-out revoke the record and send [`renderClearCookie`](/en/sdk/api/std/auth/session/#item-renderClearCookie) in a `Set-Cookie` header. For a token without server state see [HTTP and sessions](/en/sdk/network/http/).
