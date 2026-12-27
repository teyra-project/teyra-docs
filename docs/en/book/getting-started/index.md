# Install and run

Teyra compiles `.te` files into native programs. This book covers **0.106.0 Release Preview**. The following chapters build a CLI program, add a test, and reuse its state model in a windowed application.

## Install

On macOS and Linux, use the terminal to install Teyra.

~~~bash
curl -fsSL https://movpushmov.dev/teyra-language/install.sh | sh
~~~

On Windows, install from PowerShell.

~~~powershell
irm https://movpushmov.dev/teyra-language/install.ps1 | iex
~~~

Open a new terminal and run `teyra --version`. Use `teyra self-update` to update a Preview installation. Native builds require Clang and the platform toolchain.

## Create a project

~~~bash
teyra create hello --type cli
cd hello
teyra run
~~~

The command reads the entry from `project.json`. Replace `src/main.te` with this program and run it again.

<<< @/../examples/hello.te{te}

The program prints `Hello, Teyra!`. The compiler ships `std/io`, and execution starts in `main`.

## Check and build

~~~bash
teyra check
teyra build --prod
~~~

`check` validates source code, including ownership. `build` also compiles and links the executable, then prints its path.
