# Choosing an execution provider

For a small graph of linear layers and activations, try [`sequential`](/en/sdk/compute/tensors/). If you already have a graph from an external engine or need automatic differentiation, select a native integration.

| Module | Use case | Runtime requirements |
| --- | --- | --- |
| [`std/ml/onnx`](/en/sdk/api/std/ml/onnx/) | Named ONNX feed and fetch with CPU or Core ML | ONNX Runtime and its C API table bridge |
| [`std/ml/tensorflow/graph`](/en/sdk/api/std/ml/tensorflow/graph/) | Execute a serialized GraphDef | Native TensorFlow C profile |
| [`std/ml/libtorch`](/en/sdk/api/std/ml/libtorch/) | CPU tensors with automatic differentiation | LibTorch library and SDK adapter |
| [`std/ml/mlx/async`](/en/sdk/api/std/ml/mlx/async/) | Asynchronous operations on CPU or Metal | Compatible MLX C build and available device |

Check the target OS and architecture in the reference. The compiler can validate calls without the library installed. Execution also requires a native package with the expected ABI. The examples below are compile-checked functions. External models and libraries are separate dependencies.

## Query an ONNX model

Suppose a graph expects two features per row, with input `X` and output `Y`. Pass the model bytes to the function. A graph that requires a different fixed batch size will produce a `runF32` error.

<<< @/../examples/onnx-inference.te{te}

Reuse a single session for a series of requests. The provider name appears in the output and in `session.providerSelection()`. CPU is expected with `CpuOnly`. With `AllowCudaWithCpuFallback` the current profile reports `fallbackUsed: true`. It rejects `RequireCuda` because CUDA is unavailable in this profile. [`openOnnxCoreMlSession`](/en/sdk/api/std/ml/onnx/#item-openOnnxCoreMlSession) offers a separate choice between `RequireCoreMl` and `AllowCpuFallback`.

## Differentiate one weight

For a loss of `w²`, the derivative is `2w`. At `w = 3` and a learning rate of 0.25 the next weight is `3 − 0.25 × 6 = 1.5`.

<<< @/../examples/libtorch-step.te{te}

`backward` requires a single-element result. `sgdStep` creates a fresh tensor with gradient tracking. Copy the required values before closing it. For further vector operations, [`withCreatedTensor`](/en/sdk/api/std/ml/libtorch/#item-withCreatedTensor) handles closure after your callback.

## Saving state

In [`std/ml/tensorflow`](/en/sdk/api/std/ml/tensorflow/) use `tensorflowSaveScalarCheckpoint` with `tensorflowRestoreScalarCheckpoint` for the native V1 format, and `saveTensorflowScalarCheckpoint` with `loadTensorflowScalarCheckpoint` for JSON. GraphDef loading has its own API. To include a dataset cursor and optimizer state, use a [combined training checkpoint](/en/sdk/compute/training/).
