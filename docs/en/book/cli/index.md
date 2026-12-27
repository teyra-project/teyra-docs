# A command-line tool

Build a small `serve` utility that validates settings before opening a network port. Its output will be a port number or a diagnostic. Help, version and JSON settings share one declaration.

Create three files in an empty directory. This chapter uses a desktop Teyra target.

## 1. Declare an option

Save this as `settings.te`. The record defines the result type. The declaration maps it to user input. Help will include the short flag `-p`, the long name `--port`, the default and a description.

<<< @/../examples/cli/settings.te{te}

`defaultValue` takes a string. The declared `FieldKind.Integer()` determines how to parse it. Supplying a fractional default makes the integer option fail validation.

## 2. Parse the command line

In `main.te` send the result to standard output and diagnostics to standard error. A downstream tool reading stdout can then consume the port number alone.

<<< @/../examples/cli/main.te{te}

There are two decisions. First, `Result` separates a parse error. There are three successful outcomes. Only `Parsed` carries settings to use for starting a server. `Help` and `Version` print their prepared text and finish successfully.

An `int` can be zero or negative. The rule that a port must be in the range 1 through 65535 belongs to this tool, so check it after parsing.

## 3. Run and verify

~~~sh
teyra run main.te
teyra run main.te -- -p 9000
teyra run main.te -- --help
teyra run main.te -- --version
~~~

The `--` separator passes the remaining arguments to your program. For repeated runs, build an executable once.

~~~sh
teyra build main.te -o ./serve
./serve --port 4000
~~~

On Windows, name the executable `serve.exe` and run `.\serve.exe` from PowerShell.

| Program arguments | Standard output | Exit status |
| --- | --- | --- |
| no arguments | `8080` | 0 |
| `-p 9000` | `9000` | 0 |
| `--version` | `serve 1.0` | 0 |
| `--help` | option list | 0 |
| `-p 0` | empty, diagnostic on stderr | 2 |
| `--helpful` | empty, unknown flag on stderr | 2 |

## 4. Test the contract

In `settings-test.te` use the same declaration without accessing real process arguments. Check JSON with missing options, an unknown property, a short flag and the help branch.

<<< @/../examples/cli/settings-test.te{te}

~~~sh
teyra test settings-test.te --memory-check
~~~

**Exercise.** Add a text field `host` to `Settings`, give it a `FieldKind.Text()` option with default `"localhost"` and register it via `spec.option`. Check that `--host example.org` and JSON with the same key agree.

[CLI declaration API](/en/sdk/api/std/schema/cli/) · [Processes](/en/sdk/api/std/process/) · [Configuration layers](/en/sdk/system/configuration/)

## Next

Add a [progress indicator](/en/sdk/runtime/terminal/) on `stderr` and try redirecting output to a file. For repeatable options and subcommands, see [`CliCommand`](/en/sdk/api/std/console/cli/).
