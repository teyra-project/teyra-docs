# Hashing data

`std/crypto/sha256_stream` · Incremental SHA-256 for byte streams.

A hash is computed over bytes. If data arrives in chunks, pass each chunk to `update` in order. `finish` returns the digest.

<<< @/../examples/incremental-hash.te{te}

For files, use bounded reads or `std/crypto/sha256_file`. Choose the keyed algorithm for a MAC. For passwords, use `std/auth/password` with the provider policy.

[SHA-256 API](/en/sdk/api/std/crypto/sha256_stream/) · [Cryptography and authentication](/en/sdk/api/#group-security)
