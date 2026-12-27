# Archives and compression

`std/archive`, `std/compress` · File and stream formats.

An archive holds entries with names, kinds, and contents. This example performs a one-file USTAR round trip in memory.

<<< @/../examples/archive-roundtrip.te{te}

`encodeBounded` and `decodeBounded` let you set limits on entry count, archive size, file size, and path length. Compression is a separate choice. The SDK includes USTAR, ZIP, gzip, zstd, lz4, Brotli, and zlib. Handle paths and name collisions when writing decoded files to a selected directory.

[std/archive/tar API](/en/sdk/api/std/archive/tar/) · [Files and archives](/en/sdk/api/#group-storage)
