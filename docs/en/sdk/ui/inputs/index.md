# Input and forms

`std/ui`, `std/ui/input` · Desktop and mobile hosts.

`TextInput` accepts a `Store<TextEditor>`. The same editor manages text, selection, and input composition. Keep it alive across redraws and supply a descriptive label.

<<< @/../examples/input.te{te}

## Submit a form

In the submit handler, read `name.get().text()`, validate it, and store the pending state in your model. Pure validation can be a computed value. Start network calls from an event handler or effect.

For a form with reactive errors and validation rules, use [fields from std/forms](/en/sdk/state/forms/).

Test the software keyboard, IME composition, and editing on the target host. Selection and accessibility behavior can depend on the platform and field configuration.

## Check a draft before submission

Suppose an order is limited to ten copies. The draft `12` parses successfully but exceeds the order limit. [`validate`](/en/sdk/api/std/ui/kit/controls/#item-NumberInput.validate) checks field settings. [`parsedValue`](/en/sdk/api/std/ui/kit/controls/#item-NumberInput.parsedValue) returns the number. After `semantics()?` check `valid` and `inRange` separately.

<<< @/../examples/control-values-test.te{te}

A user can pause after typing `12.`. Parsing a fractional part requires digits after the decimal point. Keep the draft for the next edit. In the second test the alpha byte moves from the end of the string to the start of the packed color. The phone parser returns a plus and digits. Format validation alone cannot verify that a number exists.

## Preserve selection and in-progress input

[`TextEditor`](/en/sdk/api/std/ui/input/#item-TextEditor) offsets use UTF-16 units. Selection endpoints must fall on grapheme boundaries. In `A🌙B` the moon takes two units. Position 2 falls inside it, so `select(1, 2)` fails.

<<< @/../examples/editor-composition-test.te{te}

`enableHistory()` turns on history. After replacement with `insert`, `undo` restores both text and selection. Use `setText` for a complete reset that clears history.

During IME input a tentative fragment appears on screen. Use `displayText()` for a preview and `text()` to submit the committed value. A protected input shows one dot per grapheme. [`editorOffset`](/en/sdk/api/std/ui/input/policy/#item-ProtectedText.editorOffset) maps a masked position back to an editor offset.
