---
aside: false
pageClass: sdk-entry
---

<script setup>
import SdkHome from '../../.vitepress/theme/SdkHome.vue'
import { data } from '../../.vitepress/guide-index.data.mjs'
</script>

# Teyra SDK

<SdkHome />

## Reading the examples

These pages describe `main` <code>{{ data.revision || 'local' }}</code> and compare declarations against <code>{{ data.release }}</code>. Use `teyra --version` for the base compiler version and `teyra self-update --check` for the exact Preview release. The search above lets you filter declarations by release and platform.

Modules are grouped by library. For example, [`std/app`](/en/sdk/std/app/) includes [HTTP service documentation](/en/sdk/std/app/docs/) and [request tracing](/en/sdk/std/app/otel/). Both paths work in Preview 8. Run `teyra check` to verify imports in an existing project.

If you used the [Preview installer](/en/book/getting-started/), run `teyra self-update` to update the SDK. [Preview compatibility](/en/sdk/compatibility/) shows how many examples passed type checking in each version and links to any signatures that differ in the checks. A call marked `main · Preview` passed type checking with both editions on the indicated target.

- **Signature** shows which inputs the function owns, what it borrows and what it returns. The [references chapter](/en/book/references/) explains `&` and `&mut`.
- **Call** shows how to write an expression. Supply variables such as `request` and `session` from your program. Expand the full example for types and imports.
- **Example with typed inputs** can be saved as `example.te`. Run the command above the code to check it. The empty `main` lets the compiler check a standalone file. Copy the imports and `example` into your project and call it with your own data. For native callbacks, the example shows the argument order the host uses.
- **From the SDK tests** shows an excerpt with a file name and line number. Some variables belong to the surrounding test. Run standalone `test` blocks from the guides with `teyra test file.te`.

Type checking does not grant device access or install system libraries. The guides point out when you need a driver, service, model or hardware permission.

::: details Choose an overload and run an example

[Search for `std/text#split`](/en/sdk/?q=std%2Ftext%23split) to find the function that splits a string into parts. Both [overloads of `split`](/en/sdk/std/text/#item-split) return `string[]`. Use the third parameter, `limit`, when you only need the first few parts.

Save this code in `read-api.te` and run `teyra run read-api.te`.

<<< @/../examples/read-api.te{te}

The first call returns three parts, ending with `winter.jpg`. The second stops after two parts, ending with `2026`. Change `2` to `3` and read `prefix[2]`. Array indices start at zero.

For an exact match, search for [`std/text#split(text,separator,limit)`](/en/sdk/?q=std%2Ftext%23split%28text%2Cseparator%2Climit%29). Parameter names let you jump straight to the overload you need.
:::
