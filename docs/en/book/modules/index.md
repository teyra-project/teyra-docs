# Modules and assets

A command-line tool and a window both display item counts. They need different layouts, but they should agree on the labels `1 item` and `3 items`. Put the wording in a module, let the caller choose where to display it, and test it without launching the app.

## Separate formatting from output

Start with two files. In an empty directory, create `src/message.te`.

<<< @/../examples/modules/message.te{te}

Each `.te` file is a module. The `export` modifier makes the function available to other modules. The parameter `&string` borrows the name for reading. The caller owns the returned string.

In `src/main.te`, import the function and decide where the text goes.

<<< @/../examples/modules/main.te{te}

Run this command from the directory containing `src`.

~~~bash
teyra run src/main.te
~~~

The program prints `Hello, Teyra!`. The path `./message` starts in the directory of **the importing file**. The path `std/io` selects an [SDK module](/en/sdk/api/std/io/#item-print).

## Give several files one public entry point

Now implement the item counts. Arrange the files so the program and its test can use the same public name.

~~~text
src/
  labels/
    format.te
    index.te
  main.te
tests/
  labels-test.te
~~~

Keep the helper `units` private in `src/labels/format.te`. The public function `label` takes an `int` count and returns a formatted string. This example assumes nonnegative counts.

<<< @/../examples/workshop-labels/src/labels/format.te{te}

In `src/labels/index.te`, list what callers can import through this module.

<<< @/../examples/workshop-labels/src/labels/index.te{te}

Replace the contents of `src/main.te`. The word `as` gives the function a local name, `itemLabel`. Other modules still know it as `label`.

<<< @/../examples/workshop-labels/src/main.te{te}

In `tests/labels-test.te`, check the boundary between singular and plural. The path starts with `../` because `tests` sits beside `src`.

<<< @/../examples/workshop-labels/tests/labels-test.te{te}

~~~bash
teyra run src/main.te
teyra test tests/labels-test.te --memory-check
~~~

The program prints two lines. The test also covers zero.

~~~text
1 item
3 items
~~~

If you rename `format.te`, only the path in `index.te` needs to change. A re-export like this helps when several callers share an API. The two files at the start of the chapter can use a direct import.

## Diagnose an import error

| What you see | What to check |
| --- | --- |
| A list of `module candidates` | The compiler is looking for a file. Check the importing directory and the filename |
| `'units' is private` when importing from `./labels/format` | The module exists, but `units` has no `export` |
| `'units' is not declared` when importing from `./labels/index` | This module exposes only `label` |

**Preview and main.** The explicit path `./labels/index` works in both versions. In `main`, `./labels` also works for this directory tree. Preview 6 looks for `labels.te` and its [platform variants](/en/book/platforms/). That shorter path never reaches `labels/index.te`.

In a project with entry point `src/main.te`, this program can use `@/labels/index`. Here `@/` points to `src`. In `main`, you can also add `"aliases": { "@labels": "./src/labels" }` to [`project.json`](/en/book/project/). The path is relative to the manifest. An import of `@labels/index` then reaches the same file. Preview 6 treats `@labels` here as a package name.

## Embed text at build time

For a fixed message, put `Embedded at build time` in `src/assets/notice.txt` as UTF-8 without a trailing newline. Save this example separately in `src/notice.te`.

<<< @/../examples/module-assets.te{te}

~~~bash
teyra build src/notice.te -o notice
./notice
~~~

On Windows, use `-o notice.exe` and run `.\notice.exe`. The output is `Embedded at build time`. Edit the text file and run the same executable again. It still prints the old line. Running `teyra run src/notice.te` rebuilds the program and shows the new text.

| Import mode | Value type | Example |
| --- | --- | --- |
| `"text"` | `string` | UTF-8 help text |
| `"json"` | [`Json`](/en/sdk/api/std/json/#item-Json) | Initial settings |
| `"bytes"` | `u8[]` | Image bytes |

Each mode has a **1 MiB limit per file**. Keep assets inside the source tree. Embedded content ships with the program, so keep passwords and tokens out of it. For data that changes after installation, use [file I/O](/en/sdk/system/files/).

**Practice.** Add a check that `label(2)` returns `"2 items"`. Rename `format.te` to `quantity.te`, update the re-export, and run both label commands again. The test and entry point should still use their original imports.
