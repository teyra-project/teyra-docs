# Tensors and CPU inference

Consider two rows with three features each. To iterate over the second feature, you can swap the axes. The cost depends on whether the next operation requires contiguous storage.

## Views and copies

[`std/ml/tensor`](/en/sdk/std/ml/tensor/) keeps `CpuF32Tensor` values in a shared immutable array. A view describes its starting position, dimensions and strides. Both strides and indices count elements.

<<< @/../examples/tensor-view-test.te{te}

| Expression | Shape | Strides | Logical rows |
| --- | --- | --- | --- |
| `rows` | 2 × 3 | 3, 1 | 1 2 3 · 4 5 6 |
| `columns` | 3 × 2 | 1, 3 | 1 4 · 2 5 · 3 6 |
| `packed` | 3 × 2 | 2, 1 | 1 4 · 2 5 · 3 6 |

Adjacent entries in each row of `columns` lie three slots apart. Simply flattening the original storage would lose the desired order. `contiguous()` makes an independent dense copy, so `reshape([6])` yields `1, 4, 2, 5, 3, 6`. Selecting a range with `narrow` and reading it with `at` needs no packing.

## Sizing storage

[`CpuTensor`](/en/sdk/std/ml/tensor/#item-CpuTensor) offers two ways to read bytes. `copyBytes()` keeps the physical layout. `copyLogicalBytes(maxBytes)` visits elements in logical order. Take a matrix of shape `[2, 2]` with strides `[3, 1]` and type `F32`. It uses positions 0, 1, 3 and 4. [`storageBytes`](/en/sdk/std/ml/metadata/#item-storageBytes) returns 20 bytes, while the four values occupy 16 bytes. This matters when reading matrices with row padding.

## A two-layer classifier

On `main` the [`model`](/en/sdk/std/ml/models/) extension checks the network description. [`sequential`](/en/sdk/std/ml/sequential/#item-sequential) binds it to weights by layer name. For `Linear` use weights in `[outputs, inputs]` order. Input rows are shaped `[batch size, features]`.

<<< @/../examples/main/score-model-test.te{te}

The identity matrix preserves both scores. `Softmax` over the last axis turns the equal scores in row one into two probabilities of 0.5. In row two, a difference of two gives about 0.881 and 0.119. The `forward` method runs on CPU and skips `Dropout` during inference.

Next, [load named weights](/en/sdk/compute/models/) or [save training state](/en/sdk/compute/training/).
