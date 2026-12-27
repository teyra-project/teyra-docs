# Files and directories

`std/fs`, `std/path` · Native targets with filesystem access.

`std/path` joins path components using platform rules. `std/fs` reads and writes files and reports a `Result`. This example uses a directory the application has already chosen or created.

<<< @/../examples/files.te{te}

## Bound your file operations

For large files, read bounded ranges. For atomic publication, use the operations in `std/fs/atomic` with the appropriate creation or replacement policy. On mobile, start in the app's data directory and obtain permission for external files through the system document interface.

## Publish a file without intermediate states

Suppose another process reads your state file during a save. Stage the data in the same directory and publish it with `writeTextAtomic`. Keep the existing parent directory under your control throughout the operation.

| Goal | Call | What to check |
| --- | --- | --- |
| Claim a free name | `AtomicWriteMode.CreateNew` | An occupied name gives an error. The old file stays in place. |
| Publish a new version | `AtomicWriteMode.Replace` | The new entry may have its own permissions. |
| Update an executable script | `replaceTextAtomicPreservingMode` | Check availability on the target platform. |

<<< @/../examples/atomic-file-test.te{te}

`café` has four letters and occupies five bytes in UTF-8. `readFileTextBounded` enforces a limit for the whole file. `readFileRange` reads up to the requested byte count at an offset. The two calls observe separate snapshots. Concurrent updates could make concatenated chunks come from different versions.

On macOS, a temporary directory path can contain symbolic links. Range reads reject such paths. This test uses `canonicalize` to resolve the system path **before** creating the private temporary directory. Checking the `publish` result after `cleanup` lets the directory be removed even when the function returns `Err`.

On POSIX, directory synchronization can fail after replacement has taken place. Before retrying `CreateNew`, check what reached the disk.

## Choose an access pattern

- To find configuration in an ancestor directory, use [`findUp`](/en/sdk/api/std/fs/find_up/). The nearest directory wins, with ties resolved in input order.
- For a source tree use [`walk`](/en/sdk/api/std/fs/walk/). In [patterns](/en/sdk/api/std/glob/), a `**` segment spans any depth. Use `/` on all targets.
- For repeated access to nearby regions of a large file, consider [mapping a range](/en/sdk/api/std/fs/mmap/). Each read returns a byte copy. Call `close` explicitly when done.
- To observe changes, call `poll` on a [watcher](/en/sdk/api/std/fs/watch/) to compare metadata snapshots. Budget for polling on the calling thread. An edit that preserves the size and timestamp can go undetected.

## Read a binary record

The first two bytes hold a big-endian integer. Next comes a variable-length byte count and the UTF-8 string itself. The test reserves exactly five bytes.

<<< @/../examples/packet-test.te{te}

After the header there are two bytes left. Asking for three gives an error and leaves the offset at three. Request exactly two and the same cursor can finish reading the record. Choose `ByteBuffer` for a growable message with an upper bound and `ByteWriter` for a known packet size.

[File API](/en/sdk/api/std/fs/) · [Atomic operations](/en/sdk/api/std/fs/atomic/) · [Temporary files](/en/sdk/api/std/fs/temp/) · [Buffers and cursors](/en/sdk/api/std/io/buffer/)

## Preserve unknown protobuf fields

The message below has two fields. The first carries a counter change of `-2`. The second came from a newer application. To forward the message while preserving the second field, retain the original fields via [`scanWireFields`](/en/sdk/api/std/protobuf/message/).

<<< @/../examples/protobuf-wire-test.te{te}

The first byte `8` holds field number 1 with varint wire type. The next byte `3` encodes `-2` with ZigZag. After reading the number, `nextOffset` is 2 and points at the next field key. With a one-field limit, parsing the entire message fails as expected.

[Wire types](/en/sdk/api/std/protobuf/wire/) · [Scalar codecs](/en/sdk/api/std/protobuf/codec/) · [Proto3 declarations](/en/sdk/api/std/protobuf/schema/)
