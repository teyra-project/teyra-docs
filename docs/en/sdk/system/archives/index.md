# Archives and compression

`std/archive`, `std/compress` · File and stream formats.

An archive holds entries with names, kinds, and contents. This example performs a one-file USTAR round trip in memory.

<<< @/../examples/archive-roundtrip.te{te}

`encodeBounded` and `decodeBounded` let you set limits on entry count, archive size, file size, and path length. Compression is a separate choice. The SDK includes USTAR, ZIP, gzip, zstd, lz4, Brotli, and zlib. Handle paths and name collisions when writing decoded files to a selected directory.

[std/archive/tar API](/en/sdk/api/std/archive/tar/) · [Files and archives](/en/sdk/api/#group-storage)

## Fetch a single ZIP member

Suppose an app reads its logo from a resource pack. Parse the directory once and request the member by its exact name. `ZipArchive.parse` validates record layout and headers. `readEntry` checks the length and CRC32 of the bytes you actually retrieve.

<<< @/../examples/zip-entry-test.te{te}

Here `Stored` keeps the two bytes verbatim. Adding the same name twice fails. Try `Deflate` on a platform with zlib and compare archive lengths. For two bytes, overhead may exceed the savings. For repeatable output with varying input order, set `sorted` and supply the same timestamps.

## Choose a decoder

| Data | Call |
| --- | --- |
| gzip, Zstandard or LZ4 header | [`decompressByMagic`](/en/sdk/api/std/compress/) with limits |
| Protocol specifies Brotli | Select [`decompressBounded`](/en/sdk/api/std/compress/brotli/) explicitly |
| Raw DEFLATE without a wrapper | [`inflate`](/en/sdk/api/std/compress/zlib/) |
| A `.tar.gz` archive | Decode [gzip](/en/sdk/api/std/compress/gzip/), then [USTAR](/en/sdk/api/std/archive/tar/) |

Apply limits at both stages for `.tar.gz`. Limiting compressed input alone leaves the file count and expanded size unconstrained. When the format is known, select it explicitly. Check for an available implementation with `providerAvailable`.

[ZIP reference](/en/sdk/api/std/archive/zip/) · [Write to disk](/en/sdk/system/files/)
