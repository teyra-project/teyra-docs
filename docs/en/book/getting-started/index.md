# Install and run

Build a program that prints one line. First run it with `teyra run`, then produce an executable you can launch directly.

The examples use **Teyra Release Preview 8** (`v0.106.0-preview.8`). The [SDK](/en/sdk/) lists the imports, signatures and supported platforms for each library.

## 1. Check your tools

If you have Teyra installed, skip to the version checks. On macOS or Linux, run the Teyra project's installer in a terminal.

~~~sh
curl -fsSL https://movpushmov.dev/teyra-language/install.sh | sh
~~~

On Windows, use PowerShell.

~~~powershell
irm https://movpushmov.dev/teyra-language/install.ps1 | iex
~~~

Open a new terminal and run these commands one at a time.

~~~sh
teyra --version
clang --version
~~~

The first command checks that your shell can find `teyra`. Previews 7 and 8 both print `teyra 0.106.0 (release preview)`.

The second command checks for Clang. Building a native program also requires your platform's system libraries and linker. If you installed Clang in a different location, set the `TEYRA_CLANG` environment variable to its path.

### Check your Preview number and update

If you used the installer on this page, run `teyra self-update --check`. This compares your installation to the Preview channel and leaves your files in place.

- `v0.106.0-preview.8 is up to date` means you already have Preview 8.
- If you see `is available`, run `teyra self-update`, then repeat `teyra self-update --check`. Restart the language server in your editor to pick up the new version.
- If you see `installed outside the release channel`, check which executable your shell starts. Run `type -a teyra` in Bash or Zsh, or `Get-Command teyra -All` in PowerShell. Rebuild source installations from the checkout. If you also installed a release, check the order of directories in `PATH`.

### Updating a Preview 7 project

Preview 8 changes 39 import paths. For example, the HTTP service documentation module now lives in `std/app/docs`, and the TCP server lives in `std/net/tcp/server`. Updating the SDK leaves your project files in place.

Find the module in the [SDK library list](/en/sdk/) and copy the path from the import block. Update imports and re-exports in your project, then run `teyra check` in the directory containing `project.json`. To check a standalone file, include its name, for example `teyra check main.te`.

When upgrading from Preview 6, see [`take` on a nullable field](/en/book/memory/), [mobile device selection](/en/sdk/ui/app/) and [test coverage](/en/book/testing/).

## 2. Run the starter project

Choose a directory that doesn't already contain a folder named `hello`.

~~~sh
teyra create hello --type cli
cd hello
teyra run
~~~

Look for `Hello from hello!`. Your tools can now build and run a project. Open two files to see where that message comes from.

- In `project.json`, the `entry` field points to `src/main.te`. From the project directory, you can run commands without specifying a file.
- In `src/main.te`, the `main` function calls `greeting()` from the adjacent module `./message` and prints the text it returns.

## 3. Change the greeting

Replace the entire contents of `src/main.te` with this program. You can leave `src/message.te` in place.

<<< @/../examples/hello.te{te}

The `import` brings [`print`](/en/sdk/std/io/#item-print) into scope from the standard library. The keyword `fn` declares a function. Empty parentheses in `main()` mean it takes no parameters. The braces hold the function body. The text in double quotes is a `string`. The call to `print` writes it followed by a newline.

~~~sh
teyra check
teyra run
~~~

The program now prints `Hello, Teyra!`. A successful `check` can be silent. It checks source code, types, and ownership. The `run` command also builds and launches the program.

**Read your first diagnostic.** Temporarily replace `"Hello, Teyra!"` in the call with `greeting` without quotes. Run `teyra check`. After the file name, line and column, look for `unknown variable or function 'greeting'`. Without quotes the compiler looks for a declaration. The new file imports only `print`. Put the quoted string back and check again.

## 4. Run the executable

Give the output a name with `-o`. The `--prod` flag enables optimization. On macOS and Linux, run these commands from `hello`.

~~~sh
teyra build --prod -o greet
./greet
~~~

On Windows, use the `.exe` extension.

~~~powershell
teyra build --prod -o greet.exe
.\greet.exe
~~~

You'll see `Hello, Teyra!` again. Change the source text and run the executable once more. It still contains the earlier greeting. Repeat the `build` command to update that file.

## Running examples from this book

Save each standalone example in a separate `.te` file. For a program with `fn main()`, run `teyra run hello.te` from the directory containing the file, replacing `hello.te` with the name you chose. For a file with a `test` block, use `teyra test filename.te`. You'll run your first test in [Values and functions](/en/book/basics/).

## Checking an example from the SDK

Open [`split`](/en/sdk/std/text/#item-split) and expand “Example with typed inputs”. Copy the whole block into `example.te` and run the command above the block. For example, on macOS with Apple Silicon you can use this command.

~~~sh
teyra check example.te --target aarch64-apple-macosx14.0
~~~

To check the code for your own system, run `teyra check example.te`. This checks the imports and the function call without running `example`. The [SDK guide](/en/sdk/#reading-the-examples) uses the same function in a program that supplies data and prints the result.

If a diagnostic points to `@embedded:std/` or `@native:native/`, compare your release with the [tested SDK version](/en/sdk/compatibility/). Open the example for the function and repeat the check with the `--target` it lists.

[Project structure](/en/book/project/) · [Modules and imports](/en/book/modules/) · [Testing and tools](/en/book/testing/)
