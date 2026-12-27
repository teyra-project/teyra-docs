<script setup>
import GuideDirectory from '../../.vitepress/theme/GuideDirectory.vue'
import { data } from '../../.vitepress/guide-index.data.mjs'
</script>

# The Teyra Book

Teyra comes with a compiler, a standard library and development tools. Start by running a command-line program. Then learn how to pass data without unnecessary copies, handle failures and write tests.

[Install Teyra and run your first program](/en/book/getting-started/) →

<<< @/../examples/hello.te{te}

Save this as `hello.te`. Running `teyra run hello.te` prints `Hello, Teyra!`. In the next chapter, [add parameters and a return value](/en/book/basics/).

**Which version do I need?** The book covers <code>{{ data.release }}</code> and <code>main {{ data.revision || 'local' }}</code>. In the [API reference](/en/sdk/api/), choose your SDK and platform to check a specific overload.

## Choose a project

| Goal | Suggested reading order |
| --- | --- |
| Write a utility | [Arguments](/en/book/cli/) → [files](/en/sdk/system/files/) → [testing](/en/book/testing/) |
| Build a server | [Errors](/en/book/errors/) → [HTTP](/en/sdk/network/server/) → [databases](/en/sdk/network/database/) |
| Create an interface | [Window](/en/sdk/ui/app/) → [JSX](/en/sdk/ui/jsx/) → [state](/en/sdk/state/reactivity/) |
| Process data | [Collections](/en/book/text-and-collections/) → [tables](/en/sdk/compute/tables/) → [tensors](/en/sdk/compute/tensors/) |
| Work with memory | [Ownership](/en/book/ownership/) → [references](/en/book/references/) → [native calls](/en/book/native/) |

## Chapters

Examples marked `main` require a build from source. Start with the shared examples if you installed Preview. For a particular function, open the [API reference](/en/sdk/api/) to see signatures, parameters, target availability and calls.

<GuideDirectory kind="book" />
