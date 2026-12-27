# Input and forms

`std/ui`, `std/ui/input` · Desktop and mobile hosts.

`TextInput` accepts a `Store<TextEditor>`. The same editor manages text, selection, and input composition. Keep it alive across redraws and supply a descriptive label.

<<< @/../examples/input.te{te}

## Submit a form

In the submit handler, read `name.get().text()`, validate it, and store the pending state in your model. Pure validation can be a computed value. Start network calls from an event handler or effect.

For a form with reactive errors and validation rules, use [fields from std/forms](/en/sdk/state/forms/).

Test the software keyboard, IME composition, and editing on the target host. Selection and accessibility behavior can depend on the platform and field configuration.
