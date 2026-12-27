# Tables and columns

Choose a representation based on the operations you will repeat. Save each example in a separate file and run it with `teyra test filename.te --memory-check`.

| Goal | Module | What to keep in memory |
| --- | --- | --- |
| Read a delimited export | [CSV](/en/sdk/api/std/data/csv/) | Source text and current record when using `next` |
| Group rows for a report | [DataFrame](/en/sdk/api/std/data/dataframe/) | Input and output columns |
| Represent missing and nested values | [Arrow](/en/sdk/api/std/data/arrow/) | Values, offsets and validity buffers |
| Write columns to a file | [Parquet](/en/sdk/api/std/data/parquet/) | A bounded dataset, with DuckDB installed |

## CSV with line breaks

A product label may contain a comma or a line break. Splitting the text on line endings would lose a field boundary. `reader` understands quotes. With headers enabled, `next` returns the first data row directly.

<<< @/../examples/csv-rows-test.te{te}

The count is three records including the header. `headerIndex` returns `-1` for an unknown column. Check this before reading a required field to distinguish an invalid header from an empty cell.

## Sales by store

There are four orders. One shop sold zero units. Keep positive quantities, calculate total units and order counts per shop and sort in descending order.

<<< @/../examples/sales-table-test.te{te}

| Shop | Units sold | Orders |
| --- | ---: | ---: |
| East | 7 | 1 |
| North | 5 | 2 |

`Count` with an empty source column name counts rows. Before joining two tables, estimate the impact of duplicate keys. Two rows on the left and three on the right with the same key produce six result rows. Set `maxJoinPairs` to bound this growth.

## An array with a missing reading

A sensor reported 18, missed a reading, then reported 23. The missing marker is stored separately from the numbers. A slice starting at position 1 contains a null followed by 23.

<<< @/../examples/arrow-batch-test.te{te}

`batchToJson` stores batch metadata. That explains why `batchFromJson` returns `ArrowBatchMetadata`. Computations on cell values require the original arrays. This API covers an in-memory model. Arrow IPC framing is outside its scope.

## Write and verify a Parquet file

This example requires a compatible DuckDB dynamic library. Check `providerAvailable()` before use. Select flat column types. A missing measurement is preserved as a separate `Null` variant.

<<< @/../examples/providers/parquet-roundtrip-test.te{te}

`finish()` completes file output. `close()` releases resources, including after an interrupted write. On the read side, `open` materializes data in memory. A small argument to `readBatch` limits only the next portion. Use `openWithLimits` to budget for the entire file before reading it.

**Exercise.** Add another East order for two units. Check that the shop remains first with nine units and two orders. Then pass one to `readBatch` and retrieve both batches before closing.
