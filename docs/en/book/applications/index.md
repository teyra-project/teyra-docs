# From a program to an app

In UI code, state lives in the model. A view reads it and builds a `Node` tree. Calls to `Store.get()` during rendering connect the state to redraws.

## Build a counter window

~~~bash
teyra create counter --type ui --platforms macos
cd counter
~~~

Save the example in `src/main.te` and run `teyra run --dev` on macOS.

<<< @/../examples/counter.te{te}

The button updates `count`. The view reads the new value and renders an updated label. A stable `key` associates the button with its actions and focus.

## Continue

See [windows and lifecycle](/en/sdk/ui/app/) for shared application source and mobile hosts. See [navigation](/en/sdk/ui/navigation/) for opening screens. Use [model scopes](/en/sdk/state/scopes/) to test state separately.
