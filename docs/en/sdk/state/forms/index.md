# Fields and validation

## A profile composed from fields

In the `main` SDK [form](/en/sdk/api/std/forms/#item-form) infers the value type from a field description. Start a toggle with `false`. For the first and last names, configure a shared normalizer and rule through [fieldType](/en/sdk/api/std/forms/#item-fieldType), then create **two instances**. They share the rules and keep separate values and errors.

<<< @/../examples/main/form-profile-test.te{te}

1. `group` groups the names. A group can reset its own fields while the form owns submission.
2. Write one field through `values.person.first`. The normalizer removes surrounding spaces. For multiple fields, pass the required keys to `setValues`.
3. Call `setErrors` with the paths returned by the server. In this test the name meets the local rule but is already taken.
4. Reset `fields.person`. The `publicName` toggle is outside that group and retains its value.

**Exercise.** Change the rule to accept one-letter names. Check that an input containing just a space still fails after normalization. Run the test without a window.

## A standalone field and asynchronous validation

Use `createField` for a standalone field object. `fill` edits its value, `touch` marks interaction and `validate` runs validation. The next example runs on Preview too.

<<< @/../examples/form-field.te{te}

`innerErrors` holds local rule failures and `setOuterErrors` accepts external messages. Read the combined `errors` signal in your interface. Put asynchronous validation in `FieldOptions.validateAsync` and display progress through `isValidationPending`.

Use `createArrayField` for repeated entries and `createWizard` for steps. For existing fields with a custom submission handler see [createForm](/en/sdk/api/std/forms/#item-createForm).

[All form types and functions](/en/sdk/api/std/forms/) · [Input in a view](/en/sdk/ui/inputs/) · [Query state](/en/sdk/state/query/)
