# Batches and training

After a restart, resume at the right sample with the same optimizer momentum. [`std/ml/workflow`](/en/sdk/api/std/ml/workflow/) saves weights, velocities, step count, epoch position and gradient scale together.

## Resume at the third sample

Five samples are grouped into pairs without shuffling. After the first pair the cursor points at sample 2. The example uses a precomputed gradient. Its original value is 2 and multiplication by 8 gives 16.

<<< @/../examples/main/batch-checkpoint-test.te{te}

There is no accumulated velocity at the start. `scaledSgdStep` divides 16 by 8 and subtracts `0.25 × 2` from the weight. This leaves 2.5 in the checkpoint. On overflow check `applied`. A skipped step retains weights and step count while reducing the scale. Keep the indices if you need to retry the batch before calling `cursor.next()` again.

::: warning SDK version
This example was tested on `main`. In Preview 6 reading an SGD checkpoint fails to compile because `std/ml/train` expects an older return type from `Json.get`.
:::

## What to persist

| Goal | State to keep |
| --- | --- |
| Reproduce sample order | [`BatchCursor.snapshot`](/en/sdk/api/std/ml/batch/#item-BatchCursor.snapshot) and the original configuration |
| Load weights and momentum independently | [`saveSgdCheckpoint`](/en/sdk/api/std/ml/train/#item-saveSgdCheckpoint) |
| Resume an epoch with loss scaling | [`saveTrainingCheckpoint`](/en/sdk/api/std/ml/workflow/#item-saveTrainingCheckpoint) and the same `BatchConfig` |

A cursor stores indices. Keep the dataset and its version separately. `restoreBatchCursor` checks size, shuffling, seed and epoch, but replacing a row in a dataset of the same size is invisible to the cursor. Here `dropLast: false` preserves the final short batch `[4]`.
