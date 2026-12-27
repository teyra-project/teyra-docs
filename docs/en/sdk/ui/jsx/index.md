# Components and JSX

`std/ui` · The compiler supports JSX directly in `.te` files.

A custom component can be an ordinary function that accepts properties. In this example it returns a `string`. Windowed UI components usually return a `Node`.

<<< @/../examples/greeting.te{te}

## Children and props

Place children directly inside a component such as `<Column>…</Column>`. Write property expressions inside `{…}`. If a property needs an owned object while the original owner also retains it, clone the value or handle according to the property's contract.

Use stable, unique `key` values for interactive nodes. Use a record's identity in lists so focus and events follow the record. [Input](/en/sdk/ui/inputs/) and [dialogs](/en/sdk/ui/dialogs/) demonstrate interactive children.

## Pass props and reveal details on click

**On main.** `Heading` takes typed props and gives `size` a default in its parameter list. `Card` reads the same store in the button label and a conditional child.

<<< @/../examples/main/jsx-card-test.te{te}

Initially the card has two children. Expanding adds a third. The test builds both states explicitly to check the tree without opening a window. A mounted UI tracks the JSX expression that reads a store. Writing `expanded.value` updates the label and conditional branch. `Heading` needs no explicit subscription.

- Read a reactive value inside the expression that should update. A value captured earlier remains a snapshot.
- Write state in the event handler. Component construction may happen more than once.
- For several siblings without a container, use a fragment `<>…</>`. It returns `Node[]`.

[Field assignment](/en/sdk/state/reactivity/) · [Theme context](/en/sdk/ui/theme/) · [Sizing and styles](/en/sdk/ui/layout/)
