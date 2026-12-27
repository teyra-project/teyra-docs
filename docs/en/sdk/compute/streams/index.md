# CUDA streams and rank groups

When one stream writes a buffer and another reads it, the order of calls on the CPU alone is insufficient. Express a dependency between the operations. Distributed training adds a second boundary. Before publishing a checkpoint, all processes must agree on the same weights.

## Hand a buffer between streams

The following [ordering model](/en/sdk/api/std/ml/cuda/order/) runs on a CPU. Buffer 0 has a pending write and buffer 1 is free.

<<< @/../examples/cuda-order-test.te{te}

`handoff` allows a read to be scheduled after the write. Confirmation of the `used` event proves the write finished too. A second `complete` call never returns those indices again.

On a Linux device use [`CudaStream.waitFor`](/en/sdk/api/std/ml/cuda/#item-CudaStream.waitFor) to manage ordering. It enqueues the dependency on CUDA. When the CPU needs the result, await `submission.wait()` before calling `download()`.

`sgemm` takes three different buffers in **column-major order**. For a matrix with rows `[1, 2]` and `[3, 4]`, pass `[1, 3, 2, 4]`. The formula `C = αAB + βC` stores the product when `α = 1` and `β = 0`. Cancelling a task waiting on the event does not establish that the device has finished using memory.

## Readiness and ownership

- [`std/ml/stream`](/en/sdk/api/std/ml/stream/) hands off an already prepared value once. Copies share the same token state.
- [`std/ml/dlpack`](/en/sdk/api/std/ml/dlpack/) accepts a ready CPU tensor from an external producer. `withView` temporarily pins storage. Copy the values to keep them after closing the view.
- [`std/ml/dlpack/cuda`](/en/sdk/api/std/ml/dlpack/cuda/) requires dense F32 on the right device and readiness evidence from the producer. The consumer gets an independent copy. Keep the producer library and original data alive until the deleter runs.

## Agree on a restart point

This test checks [`agreeDistributedCheckpoint`](/en/sdk/api/std/ml/distributed/#item-agreeDistributedCheckpoint) without a cluster. Its digests are synthetic. In an application derive them from the actual checkpoint contents.

<<< @/../examples/rank-checkpoint-test.te{te}

A missing acknowledgment or a different digest blocks publication. Once the group agrees on step 48 in epoch 7, a group of three processes can start in epoch 8. The application restarts processes and transfers weights.

For real NCCL communication, distribute one `ncclUniqueId()` result to all processes. Keep the creator alive until all ranks join. `allReduceF32Sum` replaces each buffer with the group sum. Divide the result by the group size for a mean.
