# Components and JSX

`std/ui` · The compiler supports JSX directly in `.te` files.

A custom component can be an ordinary function that accepts properties. In this example it returns a `string`. Windowed UI components usually return a `Node`.

<<< @/../examples/greeting.te{te}

## Children and props

Place children directly inside a component such as `<Column>…</Column>`. Write property expressions inside `{…}`. If a property needs an owned object while the original owner also retains it, clone the value or handle according to the property's contract.

Use stable, unique `key` values for interactive nodes. Use a record's identity in lists so focus and events follow the record. [Input](/en/sdk/ui/inputs/) and [dialogs](/en/sdk/ui/dialogs/) demonstrate interactive children.

## Give each bookmark its own state

Two Save buttons share behavior and keep separate values. Call `bookmark(key)` once per record. The returned `fn(): Node` retains its own `Store<bool>`. Call that function each time you need to rebuild the button.

<<< @/../examples/ui-lesson-state-test.te{te}

Save the example as `ui-lesson-state-test.te` and run `teyra test ui-lesson-state-test.te`. [`dispatch`](/en/sdk/api/std/ui/#item-dispatch) looks up an action by its `u64` key. Valid keys range from 1 through 2⁶³ − 1. Here `12` changes only the second bookmark. Calling `first()` and `second()` reads the stores again, so the test can check both captions without a window.

| What happened | Result of `dispatch` |
| --- | --- |
| The handler ran | `Ok(true)`. Check the outcome in the model. |
| No action for this key | `Ok(false)`. |
| Two buttons have the requested key | `Err` before either handler runs. |

Moving `store(false)` inside the returned function would reset the bookmark on each call. A single module-level store would give both buttons in the same [scope](/en/sdk/state/scopes/) a shared value. For a sortable list keep the functions by record ID.

## Pass props and reveal details on click

**On `main`.** `Heading` takes typed props and gives `size` a default in its parameter list. `Card` reads the same store in the button label and a conditional child.

<<< @/../examples/main/jsx-card-test.te{te}

Initially the card has two children. Expanding adds a third. The test builds both states explicitly to check the tree without opening a window. A mounted UI tracks the JSX expression that reads a store. Writing `expanded.value` updates the label and conditional branch. `Heading` needs no explicit subscription.

- Read a reactive value inside the expression that should update. A value captured earlier remains a snapshot.
- Write state in the event handler. Component construction may happen more than once.
- For several siblings without a container, use a fragment `<>…</>`. It returns `Node[]`.

[Field assignment](/en/sdk/state/reactivity/) · [Theme context](/en/sdk/ui/theme/) · [Sizing and styles](/en/sdk/ui/layout/)
