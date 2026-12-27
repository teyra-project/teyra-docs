# Weights and tokenization

A weight file, vocabulary and inference engine serve different purposes. Start with the format your model already uses.

| Input | Module | Result |
| --- | --- | --- |
| Safetensors file | [`std/ml/safetensors`](/en/sdk/api/std/ml/safetensors/) | Tensor descriptors, metadata and bytes |
| BPE vocabulary in Teyra JSON | [`std/ml/tokenizers`](/en/sdk/api/std/ml/tokenizers/) | Token IDs or text |
| Supported local GGUF model | [`std/ml/llama`](/en/sdk/api/std/ml/llama/) | A model with its own vocabulary and generation context |

## Read one array from a file

Find the tensor by name and check its type and shape. A copy request has its own byte budget. Even if the entire input fits in memory, an individual operation may have a smaller allowance.

<<< @/../examples/safetensors-test.te{te}

The 2 × 2 `U8` mask takes four bytes. The second request fails with a limit of three. Descriptor fields `dataStart` and `dataEnd` measure offsets from the start of the payload. Add `file.dataStart()` to obtain an absolute file offset. Pass the original descriptor to `copyTensorBytes`.

## Where five tokens come from

The small vocabulary contains the letters `a` and `b` and the pair `ab`. The rule `"a b"` allows adjacent letters to merge. Merely listing `ab` in the vocabulary does not establish this rule.

<<< @/../examples/tokenizer-test.te{te}

Merging gives `[6, 4]`. Start and end markers give `[0, 6, 4, 1]`. Then `padTo` appends `2` on the right. On the way back, `decode` skips special tokens including `unk`. To inspect unknown characters, pass `skipSpecialTokens: false` to `decodeWithOptions`.

The reader expects the `vocab`, `merges` and `special` structure shown here. With `byteFallback: true` the vocabulary must include all 256 byte tokens from `<0x00>` through `<0xFF>`. For an existing GGUF model, use its own vocabulary.

## Check settings without a model

This test runs without weights or a native library. The cancellation token holds shared state. Create a fresh one for an independent request.

<<< @/../examples/llama-budget-test.te{te}

## Generate a short answer

Executing this function requires a compatible `llama.cpp` native library and a supported decoder model. Probe the backend with [`llamaBackendInfo`](/en/sdk/api/std/ml/llama/#item-llamaBackendInfo). On failure, inspect `kind` and `rule` in `LlamaError`.

<<< @/../examples/llama-inference.te{te}

The prompt and the 32-token output budget must fit in the context together. `generate` runs synchronously. For incremental output, call `nextToken` on a worker task and check `finished` and `reason`. A stop token can appear in the step response while being absent from the final array.

The `defer` blocks run in reverse order, freeing the generation, then the context, then the model. When serving a queue of requests, keep the model open, release the generation after each answer and call `reset` on the context before an independent prompt.

## Reproduce the check

From the book sources run `pnpm run check:llama`. It builds a temporary file following the [GGUF specification](https://github.com/ggml-org/ggml/blob/master/docs/gguf.md), compiles the function above and calls it with the prompt `hello world`. The one-layer fixture uses synthetic weights. Only the row for the letter `a` produces a positive logit. The check requires exactly 32 letters and a `MaxTokens` stop. This exercises the provider without downloading a trained model.
