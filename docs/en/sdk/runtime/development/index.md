# Versions, state and hot reload

Run an ordinary application with `teyra run --dev`. The `std/dev` libraries support custom development tools, hosts and adapters. These examples work without network access, dynamic library loading or child processes.

## Select a version from a local list

A range selects the update line. For `^1.2.0` the best candidate below is `1.4.1`. With no match, `maxSatisfyingVersion` returns `null`. To consider several dependencies together, pass the roots and all available candidates to [`resolvePackageLock`](/en/sdk/api/std/dev/package/#item-resolvePackageLock).

<<< @/../examples/dev-versions-test.te{te}

[`std/dev/git`](/en/sdk/api/std/dev/git/) inspects a local repository via libgit2. Use `status` or `diff` for a change report. The `checkoutPath` operation force-restores a path from HEAD and discards local changes to that path.

## Migrate state when the type changes

Suppose version one stores a visit count and version two stores a label. Keep the key and increment the descriptor version. First reject the migration to verify that the previous entry survives. Then convert the value and read it back from a serialized snapshot.

<<< @/../examples/dev-migration-test.te{te}

The [snapshot format](/en/sdk/api/std/dev/state_wire/) distinguishes `I32`, `Bool`, `Text` and `Bytes`. Store a document ID and draft content. A file descriptor or window pointer belongs to its process and needs separate lifetime management.

## Let old code finish

A host can select the next generation while a previous callback is running. A `lease` prevents its code from being unloaded early. The test separates activating the second generation from retiring the first.

<<< @/../examples/dev-lease-test.te{te}

[`std/dev/hmr`](/en/sdk/api/std/dev/hmr/) manages in-process generations and pins. For long-lived native callbacks see [`std/dev/hmr_host`](/en/sdk/api/std/dev/hmr_host/). For a child process, use [`GenerationService`](/en/sdk/api/std/dev/generation/) and match each reply against its command with [`validateGenerationReply`](/en/sdk/api/std/dev/generation_protocol/#item-validateGenerationReply).

## Limit log memory

For a long development session, bound both entry count and total text length. The `dropped` counter shows how many entries exceeded the budget.

<<< @/../examples/dev-logs-test.te{te}

The [local service supervisor](/en/sdk/api/std/dev/service/) receives its clock, process operations and readiness probes from the host. Call `tick` in your event loop and consult `nextDeadlineMs` to plan the next call.
