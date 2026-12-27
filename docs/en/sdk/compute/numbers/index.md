# Exact numbers

Choose a representation according to what a calculation must preserve.

| Task | Representation | Boundary |
| --- | --- | --- |
| Array element count | `int` | 32 signed bits |
| Record number received as a 64-bit integer | `i64` | Check the range before narrowing |
| Integer larger than a machine word | [BigInt](/en/sdk/api/std/math/bigint/) | Set a digit budget with `BigIntLimits` |
| Decimal units with a fixed step | [Decimal](/en/sdk/api/std/math/decimal/) | `i64` coefficient, scale from 0 to 18 |
| A measurement with allowed error | `float` or `f32` | Decide on a tolerance and a policy for `NaN` |

## Why thirds add up to 0.99

Divide a hundred units by three and round each share to the nearest whole unit. Taking that share three times accounts for 99 units. When the original total must survive, pass weights to [allocate](/en/sdk/api/std/math/decimal/#item-Decimal.allocate). One share will include the leftover unit.

<<< @/../examples/decimal-rounding-test.te{te}

`Decimal.money(i64(100))` means 100 minor units with two fractional places, or `1.00`. Choose `Decimal.fromUnits` for another step. Numeric equality via `equals` accounts for scale. Formatting retains that scale, so `1.50` and `1.5` produce different strings until you call `normalize()`.

## Input limits

For a large integer from a file, use [parseBounded](/en/sdk/api/std/math/bigint/#item-BigInt.parseBounded). Supply the same limits to `mulBounded` and `powBounded`. An input length limit alone cannot bound a growing product.

For signed division, `BigInt.divMod` truncates toward zero. With −7 and 2, the quotient is −3 and the remainder is −1. In [std/math](/en/sdk/api/std/math/) pay attention to `abs`. The smallest signed integer has no positive counterpart in its own type, so the result is `null`.

**Exercise.** Split 100 minor units with weights `[1, 2, 1]`. Verify 25, 50 and 25 through `units()`, then test a negative weight with `toBeErr()`.

[Statistics and matrices](/en/sdk/compute/analysis/) · [Property tests](/en/book/testing/)
