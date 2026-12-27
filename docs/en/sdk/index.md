<script setup>
import GuideDirectory from '../../.vitepress/theme/GuideDirectory.vue'
import { data } from '../../.vitepress/guide-index.data.mjs'
</script>

# Teyra SDK

Choose a task below or find a function in the [API reference](/en/sdk/api/). It covers {{ data.total }} modules, including [native bindings](/en/sdk/api/#group-native). Use the [constants index](/en/sdk/api/constants/) for named values and limits.

## Reading the examples

This reference describes `main` <code>{{ data.revision || 'local' }}</code> and compares declarations against <code>{{ data.release }}</code>. Run `teyra --version` to check your installation. [API search](/en/sdk/api/) lets you filter declarations by release and platform.

- **Signature** shows which inputs the function owns, what it borrows and what it returns. The [references chapter](/en/book/references/) explains `&` and `&mut`.
- **Call** shows how to write an expression. Supply variables such as `request` and `session` from your program. Expand the full example for types and imports.
- **Test** shows a usage scenario. Run standalone `test` blocks with `teyra test file.te`. Run examples containing `fn main` with `teyra run file.te`.

Type checking does not grant device access or install system libraries. The guides point out when you need a driver, service, model or hardware permission.

## Guides

Try `std/orm`, `Bluetooth` or `animation`. The link in the filter opens the reference for function name searches.

<GuideDirectory kind="sdk" />
