# Hashing data

Checksums depend on the original bytes. For text sent as UTF-8, hash that same sequence including all line endings.

## Pick an input method

| Input | Call | Result |
| --- | --- | --- |
| `u8[]` array | [`sha256`](/en/sdk/api/std/crypto/sha256_stream/#item-sha256) | Immediately returns 32 bytes |
| Ordered chunks | [`Sha256.update`](/en/sdk/api/std/crypto/sha256_stream/#item-Sha256.update) | Digest after `finish` |
| `Shared<u8[]>` buffer | [`sha256Buffer`](/en/sdk/api/std/crypto/sha256_buffer/#item-sha256Buffer) | `Future<Result<u8[], string>>` |
| Stable file of known positive size | [`sha256File`](/en/sdk/api/std/crypto/sha256_file/#item-sha256File) | Reads ranges up to 256 KiB |

<<< @/../examples/incremental-hash.te{te}

After `finish`, create a fresh state for the next message. Here the chunks `ab` and `c` together produce the same result as `abc`. `hex` converts 32 bytes into 64 hexadecimal characters.

<<< @/../examples/file-chunks-test.te{te}

## When a key is required

For a message authenticated with a shared secret see [`hmacVerify`](/en/sdk/api/std/crypto/hmac/#item-hmacVerify). For a signed message and a trusted public key, follow the protocol’s verification method such as [`ed25519.verify`](/en/sdk/api/std/crypto/ed25519/#item-verify). See [sign-in](/en/sdk/network/authentication/) for password storage.

In [`std/crypto/aead`](/en/sdk/api/std/crypto/aead/), `seal` returns ciphertext and tag separately. `sealCombined` appends the tag to the array. Choose the matching open function and supply the same associated data. [`AesGcm`](/en/sdk/api/std/crypto/aes_gcm/#item-AesGcm) uses a different argument order. Check the signature of the specific method.
