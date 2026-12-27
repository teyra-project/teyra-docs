# Terminal and progress

When a command writes JSON or tabular data for another process, keep its result on `stdout` and direct progress to `stderr`. Start with [CLI argument parsing](/en/book/cli/). Here we add and test output, line editing and cell updates.

On `main`, declare a required directory and an optional port with [`command`](/en/sdk/std/console/commands/). In the test, `serve public` uses port `8080` and `serve -p 3000 public` overrides it with `3000`.

## Report progress

Use `ProgressBar` when the total is known. Choose `Spinner` while waiting for work of unknown duration. `TaskList` assigns IDs and independent states to several parallel operations.

<<< @/../examples/terminal-progress-test.te{te}

The clock starts at zero. After one second the job is a quarter complete, leaving an estimated 3,000 ms. An update just 10 ms later gets suppressed. For real output use `ProgressEnvironment.detect()`, `ProgressClock.system()` and `ProgressSink.stderr()`. Set `tty: false` for output redirected to a file. Automatic detection checks `stdout`.

## Measure a line

Selection offsets count UTF-16 units. The editor moves the caret only across whole graphemes. Terminal layout uses a third measure, display columns.

| Text | UTF-16 units | Graphemes | SDK display columns |
| --- | ---: | ---: | ---: |
| `e` followed by a combining acute | 2 | 1 | 1 |
| `界` | 1 | 1 | 2 |

<<< @/../examples/terminal-width-test.te{te}

`measure` estimates display width using the SDK model. A particular font or terminal may render some symbols differently. For aligned columns in plain text, see [`Table`](/en/sdk/std/console/table/).

## Ask a question

[`Prompt`](/en/sdk/std/console/prompt/) accepts a string already read by your application. Setting `secret: true` changes the display form. The input adapter remains responsible for terminal echo. Keep `answer.text()` out of logs.

<<< @/../examples/terminal-prompt-test.te{te}

## Refresh a single cell

[`TuiBuffer`](/en/sdk/std/console/tui/) keeps a grid in memory. Compare two equal-size snapshots, then send the changed cells to a terminal. Only the counter digit changes in this example.

<<< @/../examples/terminal-diff-test.te{te}

On resize, run `TuiFrame.solve` again and create a fresh buffer. Full-screen adapters include [ncurses](/en/sdk/std/console/ncurses/) and [notcurses](/en/sdk/std/console/notcurses/). Use `probe()` to check the library and `terminalAvailable()` to check the session. Close the windows and screen when done.
