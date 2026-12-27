# Files and directories

`std/fs`, `std/path` · Native targets with filesystem access.

`std/path` joins path components using platform rules. `std/fs` reads and writes files and reports a `Result`. This example uses a directory the application has already chosen or created.

<<< @/../examples/files.te{te}

## Bound your file operations

For large files, read bounded ranges. For atomic publication, use the operations in `std/fs/atomic` with the appropriate creation or replacement policy. On mobile, start in the app's data directory and obtain permission for external files through the system document interface.
