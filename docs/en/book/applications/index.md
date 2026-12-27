# From a program to an app

Build a counter window. Pressing `+1` should change the label from `Count: 0` to `Count: 1`. To test this without a mouse or a screen, separate the data from the view and send the action to the button in a test. This example uses APIs shared by Preview 6 and `main`.

## 1. Keep the generated entry point

Create a project with three desktop targets. If you only need one platform, pass its name alone to `--platforms`.

~~~bash
teyra create counter --type ui --platforms macos,linux,windows
cd counter
~~~

The generated `src/main.te` already passes the result of `application()` to [`runUiApplication`](/en/sdk/api/std/ui/application/#item-runUiApplication). Keep that entry point. This chapter uses three files.

| File | Action | Contents |
| --- | --- | --- |
| `src/model.te` | Create | Counter value and increment operation |
| `src/application.te` | Replace contents | Window definition, view, and button handler |
| `tests/counter-test.te` | Create | Test for the click and the new label |

You can leave the other template files in place. In particular, `tests/home_test.te` continues to check the original sample screen. The counter gets its own test.

## 2. Give the model two operations

Save this code in `src/model.te`.

<<< @/../examples/workshop-counter/src/model.te{te}

Calling [`store(0)`](/en/sdk/api/std/reactivity/#item-store) creates a `Store<int>` with an initial value of `0`. The [module](/en/book/modules/) exports just two functions.

- `currentCount(): int` reads the current value through [`get()`](/en/sdk/api/std/reactivity/#item-Store.get). The view receives an integer.
- `increment(): Result<null, string>` passes a function to [`update`](/en/sdk/api/std/reactivity/#item-Store.update). That function receives an `&mut int` and changes the value in the store. Success carries no extra data. Failure carries a message.

Incrementing a local copy of the number returned by `currentCount()` would leave the store unchanged.

## 3. Connect the action to the button

Replace the entire contents of `src/application.te`.

<<< @/../examples/workshop-counter/src/application.te{te}

The function `application(): UIApplication` sets the title, initial window size, and view function. The `view` field receives the function `counterView` itself. The host can call it when it needs to build the interface. The [`Started`](/en/sdk/api/std/ui/application/#item-UIApplicationEvent) handler is registered before launch and prints `Counter started`.

Follow one click through the code.

1. `counterView(): Node` builds a column. Inside the `Text` expression, `currentCount()` reads the store. In a mounted view, that read connects the displayed text to the value.
2. The `onClick` property of `Button` receives the function `addOne`. Building the button does not call it.
3. A click runs `addOne`. It calls `increment()` and handles the [`Result`](/en/book/errors/). After a successful write, the model already contains the new value. On failure, the message goes to the console.
4. The text updates from the new value. There is no separate variable for the label.

Keep state outside `counterView`. The host can build a view repeatedly, so initializing the model or starting a request in the view can repeat that work.

## 4. Test the click without a window

Create `tests/counter-test.te`.

<<< @/../examples/workshop-counter/tests/counter-test.te{te}

~~~bash
teyra test tests/counter-test.te --memory-check
~~~

The test creates an [isolated model scope](/en/sdk/state/scopes/) to start at zero. The `caption` helper uses `match` to check that the root is a column and its first child is text. Then [`dispatch(&view, u64(1))`](/en/sdk/api/std/ui/#item-dispatch) looks up the action for key `1` and calls it.

| Result of `dispatch` | Meaning |
| --- | --- |
| `Ok(true)` | The handler ran. Check its effect on the data separately |
| `Ok(false)` | No available action matched the key |
| `Err(message)` | An error occurred while looking for the action |

The final assertion rebuilds the tree and reads `Count: 1`. This covers the connection between the button, model, and label. Check window redraws, focus, and element sizes when you launch the app.

## 5. Run the window

~~~bash
teyra check --all-targets
teyra app check . --target desktop
teyra app run . --target desktop
~~~

The first command checks the source for the targets in [`project.json`](/en/book/project/). The second selects your current desktop system. The last launches the app on that system. Launching requires the native UI service from the Teyra distribution and a graphical session.

Press `+1` twice in the `Counter` window. The label should read `Count: 2`. Close the window and launch the app again. The count starts at zero because this model keeps its value in memory. See [persistent storage](/en/sdk/state/storage/) to keep it between launches.

**Practice.** In the test, pass key `99` to `dispatch` and keep key `1` on the button. Use `toBeFalse()` to verify that no action matched, and expect `Count: 0` after rebuilding the view. Then restore the correct key and add a second press. For buttons in a [list](/en/sdk/ui/lists/), use stable, unique keys from the records themselves.

Next, extract [JSX components](/en/sdk/ui/jsx/), try [responsive layout](/en/sdk/ui/layout/), or connect a [mobile host](/en/sdk/ui/app/). Plan how to [cancel requests](/en/book/async/) if they lose their purpose when a screen closes.
