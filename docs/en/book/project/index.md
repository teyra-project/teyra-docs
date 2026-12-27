# Projects and targets

Suppose a tool must work on your development machine and on an x86-64 Linux server. Describe both targets in `project.json`. Then try a different entry point and catch an error in code that macOS and Windows builds leave out.

## Inspect the generated project

These commands work in Preview 6 and `main`. Start where there is no existing `parcel` directory.

~~~bash
teyra create parcel --type cli
cd parcel
teyra check
teyra test tests --memory-check
teyra run
~~~

The template puts `main` in `src/main.te` and `greeting` in `src/message.te`. The file `tests/message_test.te` checks the greeting. You should see one passing test and the program should print `Hello from parcel!`.

Open `project.json` at the project root.

~~~json
{
  "name": "parcel",
  "version": "0.1.0",
  "type": "app",
  "entry": "src/main.te",
  "defaultTarget": "local",
  "targets": {
    "local": "host"
  }
}
~~~

| Field | What it controls |
| --- | --- |
| `name`, `version` | Project name and version. Choose the output path separately with `-o` |
| `type` | Project kind. The `cli` template uses `app`. The compiler rejects `"type": "cli"` |
| `entry` | A `.te` file relative to the manifest directory. The path cannot go up through `../` |
| `targets` | A map of target names. The value `host` selects the machine running the compiler |
| `defaultTarget` | Target name to use without `--target`. Here `local` points to `host` |

With no path supplied, `check`, `build`, and `run` look up the directory tree for the project configuration. Try running `teyra check` from `src`. Return to the `parcel` root for the rest of the chapter.

## Choose the entry point and platform independently

Save this code in a **new** file, `src/target.te`. Keep the original `main.te` in place.

<<< @/../examples/workshop-target.te{te}

The selected OS determines which definition of `edition(): string` goes into the program. [`architecture(): string`](/en/sdk/api/std/platform/#item-architecture) supplies the second half of the line. On a Mac with Apple silicon, for example, a local run prints `other / aarch64`.

Replace the manifest with this version. It changes `entry` and adds a `linux` target.

~~~json
{
  "name": "parcel",
  "version": "0.1.0",
  "type": "app",
  "entry": "src/target.te",
  "defaultTarget": "local",
  "targets": {
    "local": "host",
    "linux": "x86_64-unknown-linux-gnu"
  }
}
~~~

~~~bash
teyra run --target local
teyra run src/main.te
teyra check --target linux
teyra check --all-targets
~~~

1. The first command runs `src/target.te` on your machine.
2. Passing `src/main.te` explicitly brings back the original greeting. The `entry` field stays unchanged.
3. Checking `linux` selects the branch that returns `"linux"` without running the program.
4. The last command checks both entries in `targets`. Look for `[local]` and `[linux]` in the output.

**Practice.** In the first definition of `edition`, temporarily replace the string `"linux"` with the number `123`. On macOS and Windows, `teyra check --target local` still passes. Running `teyra check --all-targets` reports `return value has an incompatible type` for Linux because the function promises a `string`. On Linux the local check catches it too. Restore the string and check both targets again.

## Build an executable

~~~bash
teyra build --dev -o inspect
teyra build --prod -o inspect-prod
./inspect-prod
~~~

On Windows, append `.exe` to the output names and run `.\inspect-prod.exe`. Both builds use `local`. Use `--dev` for development iterations and `--prod` for an optimized build. For `build` and `run`, `--release` is an alias for `--prod`.

A successful Linux check verifies types and ownership in the selected [modules and `@cfg` branches](/en/book/platforms/). A Linux executable also requires suitable system libraries, headers, and a linker. Test the resulting program on the target system.

## Choose a template for your next project

| `teyra create` option `--type` | Generated project |
| --- | --- |
| `cli` or `app` | An application with `src/main.te` for a [command-line tool](/en/book/cli/) |
| `ui` | An `app` with a [window definition](/en/book/applications/) in `src/application.te`. Select platforms with `--platforms` |
| `server` | A service with `local` and `linux` targets and a sample [HTTP handler](/en/sdk/network/server/) |
| `library` | A library with `src/lib.te`. Run `teyra check` from its directory |
| `low-level` | Freestanding code for the `armv7` and `i686` targets |

If editing the manifest produces `defaultTarget names an unknown target`, check the key in `targets`. The name `host` is reserved for the current machine. Give other systems their own names.

Next, [add modules and assets](/en/book/modules/), [set up tests](/en/book/testing/), or explore how development tools [transfer state during reloads](/en/sdk/runtime/development/).
