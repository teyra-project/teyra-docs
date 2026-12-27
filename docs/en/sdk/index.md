<script setup>
import GuideDirectory from '../../.vitepress/theme/GuideDirectory.vue'
import { data } from '../../.vitepress/guide-index.data.mjs'
</script>

# Teyra SDK

Choose a task below or find a function in the [API reference](/en/sdk/api/). It covers {{ data.total }} modules, including [native bindings](/en/sdk/api/#group-native). Use the [constants index](/en/sdk/api/constants/) for named values and limits.

## Reading the examples

This reference describes `main` <code>{{ data.revision || 'local' }}</code> and compares declarations against <code>{{ data.release }}</code>. The output of `teyra --version` can be identical for Preview and a build from source. [API search](/en/sdk/api/) lets you filter declarations by release and platform.

The installer provides Preview. [Preview compatibility](/en/sdk/api/compatibility/) lists examples that trigger a type error in the released SDK. A call marked `main · Preview` passed type checking with both editions on the indicated target.

- **Signature** shows which inputs the function owns, what it borrows and what it returns. The [references chapter](/en/book/references/) explains `&` and `&mut`.
- **Call** shows how to write an expression. Supply variables such as `request` and `session` from your program. Expand the full example for types and imports.
- **Example with typed inputs** can be saved as `example.te`. Run the command above the code to check it. The empty `main` lets the compiler check a standalone file. Copy the imports and `example` into your project and call it with your own data. For native callbacks, the reference shows the argument order the host uses.
- **From the SDK tests** shows an excerpt with a file name and line number. Some variables belong to the surrounding test. Run standalone `test` blocks from the guides with `teyra test file.te`.

Type checking does not grant device access or install system libraries. The guides point out when you need a driver, service, model or hardware permission.

::: details Choose an overload and run an example

[Search for `std/text#split`](/en/sdk/api/?q=std%2Ftext%23split) to find the function that splits a string into parts. Both [overloads of `split`](/en/sdk/api/std/text/#item-split) return `string[]`. Use the third parameter, `limit`, when you only need the first few parts.

Save this code in `read-api.te` and run `teyra run read-api.te`.

<<< @/../examples/read-api.te{te}

The first call returns three parts, ending with `winter.jpg`. The second stops after two parts, ending with `2026`. Change `2` to `3` and read `prefix[2]`. Array indices start at zero.

For an exact match, search for [`std/text#split(text,separator,limit)`](/en/sdk/api/?q=std%2Ftext%23split%28text%2Cseparator%2Climit%29). Parameter names let you jump straight to the overload you need.
:::

## Guides

Try `std/orm`, `Bluetooth` or `animation`. The link in the filter opens the reference for function name searches.

<GuideDirectory kind="sdk" />
