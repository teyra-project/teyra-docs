# Input and forms

`std/ui`, `std/ui/input` · Desktop and mobile hosts.

`TextInput` accepts a `Store<TextEditor>`. The same editor manages text, selection, and input composition. Keep it alive across redraws and supply a descriptive label.

<<< @/../examples/input.te{te}

## Submit a form

In the submit handler, read `name.get().text()`, validate it, and store the pending state in your model. Pure validation can be a computed value. Start network calls from an event handler or effect.

For a form with reactive errors and validation rules, use [fields from std/forms](/en/sdk/state/forms/).

Test the software keyboard, IME composition, and editing on the target host. Selection and accessibility behavior can depend on the platform and field configuration.

## Connect an editor to the model

If the model already has a `Field<string>`, call [`bindTextField`](/en/sdk/api/std/ui/forms/#item-bindTextField) once with the field, editor and their scope. This works on Preview too. Keep the binding with the model. Call `binding.input(key, label, submit)` when building the view. Pass `null` if Enter needs no separate submit action.

<<< @/../examples/ui-lesson-binding-test.te{te}

1. The field supplies the initial value. The empty editor receives `"Ana"`.
2. While the input method previews `"!"`, the model still holds `"Ana"`. After `commit` the field reads `"Ana!"`.
3. `reset()` restores the original text. When the editor is no longer needed, call `close()`. Calling it again returns `false`.

**On `main`.** For a JSX binding pass a `field` of the appropriate type. `TextInput` accepts `Field<string>`, `Checkbox` takes `Field<bool>` and `Slider` uses `Field<float>`. For example, a checkbox should change settings only for the page where it was built.

<<< @/../examples/main/ui-lesson-field-test.te{te}

You can set a string key in JSX. Use [`uiKey`](/en/sdk/api/std/ui/#item-uiKey) to get its `u64` value for [`dispatch`](/en/sdk/api/std/ui/#item-dispatch). The test triggers the action from outside the [page scope](/en/sdk/state/scopes/). The handler writes to that scope while it is open. After `dispose()` it ignores a late call. The outside value remains `false` in both cases.

## Check a draft before submission

Suppose an order is limited to ten copies. The draft `12` parses successfully but exceeds the order limit. [`validate`](/en/sdk/api/std/ui/kit/controls/#item-NumberInput.validate) checks field settings. [`parsedValue`](/en/sdk/api/std/ui/kit/controls/#item-NumberInput.parsedValue) returns the number. After `semantics()?` check `valid` and `inRange` separately.

<<< @/../examples/control-values-test.te{te}

A user can pause after typing `12.`. Parsing a fractional part requires digits after the decimal point. Keep the draft for the next edit. In the second test the alpha byte moves from the end of the string to the start of the packed color. The phone parser returns a plus and digits. Format validation alone cannot verify that a number exists.

## Reserve keys for the step buttons

[`NumberInput.build()`](/en/sdk/api/std/ui/kit/controls/#item-NumberInput.build) returns a row of three controls. With `key: 40` the decrement button gets key `40`, the editor `41` and the increment button `42`. The next independent control can start at `43`.

<<< @/../examples/ui-lesson-steps-test.te{te}

A step of 2 from 9 would reach 11. The control stops at 10 and another `stepUp()` returns `Err`. Stepping down starts at the current value and gives 8. Typing 12 by hand when the maximum is 10 makes both steps unavailable. Keep the draft and explain the accepted range.

### Decimal steps

On `main` you can adjust the gain by 0.1 per press. Test the text as well as the number. An editor showing `0.30000000000000004` would be hard to use even if the calculation were close enough.

<<< @/../examples/main/decimal-input-test.te{te}

Stepping preserves up to nine decimal places. If a press would require rounding the step itself, that button is disabled. Calling the method returns `Err` and leaves the text unchanged. A person editing the field can still type a partial value such as `1.`. Preserve that draft until they finish typing.

On Preview 6, `stepUp()` from `0.2` with a step of `0.1` returns `Err` while formatting the result. For tenths, you can store an integer count of tenths and convert to display units when presenting it.

## Preserve selection and in-progress input

[`TextEditor`](/en/sdk/api/std/ui/input/#item-TextEditor) offsets use UTF-16 units. Selection endpoints must fall on grapheme boundaries. In `A🌙B` the moon takes two units. Position 2 falls inside it, so `select(1, 2)` fails.

<<< @/../examples/editor-composition-test.te{te}

`enableHistory()` turns on history. After replacement with `insert`, `undo` restores both text and selection. Use `setText` for a complete reset that clears history.

During IME input a tentative fragment appears on screen. Use `displayText()` for a preview and `text()` to submit the committed value. A protected input shows one dot per grapheme. [`editorOffset`](/en/sdk/api/std/ui/input/policy/#item-ProtectedText.editorOffset) maps a masked position back to an editor offset.
