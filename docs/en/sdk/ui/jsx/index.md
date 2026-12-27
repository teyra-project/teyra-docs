# Components and JSX

`std/ui` · The compiler supports JSX directly in `.te` files.

A custom component can be an ordinary function that accepts properties. In this example it returns a `string`. Windowed UI components usually return a `Node`.

<<< @/../examples/greeting.te{te}

## Children and props

Place children directly inside a component such as `<Column>…</Column>`. Write property expressions inside `{…}`. If a property needs an owned object while the original owner also retains it, clone the value or handle according to the property's contract.

Use stable, unique `key` values for interactive nodes. Use a record's identity in lists so focus and events follow the record. [Input](/en/sdk/ui/inputs/) and [dialogs](/en/sdk/ui/dialogs/) demonstrate interactive children.
