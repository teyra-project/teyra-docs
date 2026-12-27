# Fields and validation

`std/forms` stores the field value, initial snapshot, dirty state, and errors in a reactive model. Define validation alongside the field. Use `fill` to edit its value, `touch` to mark interaction, and `validate` to run validation explicitly.

<<< @/../examples/form-field.te{te}

## Errors and groups of fields

`innerErrors` holds the results of field validation. Set external errors such as server responses with `setOuterErrors`. The `errors` signal combines both sources. Configure asynchronous validation with `validateAsync` in `FieldOptions` and display its progress with `isValidationPending`.

Use `createForm` to submit several fields together, `createArrayField` for repeating entries, and `createWizard` for multi-step forms. The model works with ordinary values, so you can run validation in a test without opening a window.

[std/forms API](/en/sdk/api/std/forms/) · [Text input](/en/sdk/ui/inputs/)
