# Values and functions

Calculate the cost of an order. Start with one price and a discount, then add up the items and decide whether to charge for delivery. Use small, nonnegative amounts in cents throughout, including the discount.

## 1. Read a signature

Save this program as `basics.te` and run `teyra run basics.te`.

<<< @/../examples/basics.te{te}

The program prints `Notebook` and then `1000` on the next line. Trace how it gets that amount.

1. `const label = "Notebook"` binds a name to text. The compiler infers the type `string` from the initial value.
2. `let price = 1200` creates a mutable variable of type `int`. You can spell out its type with `let price: int = 1200`.
3. In `discounted(price, 200)`, the parameter `price` receives 1200 and `discount` receives 200. The variable called `price` in `main` still holds 1200.
4. The `: int` after `)` gives the result type. The arrow `=>` returns the value of a single expression. The assignment in `main` writes 1000 back into `price`.

The parameter `discount: int = 0` lets you call `discounted(price)`. Remove `, 200` and predict the second line. It becomes `1200`. If you also remove the assignment, the call alone leaves the price in `main` unchanged.

**Check the type and write access separately.** Restore the original example. Change `let price` to `const price` and run `teyra check basics.te`. The diagnostic `cannot assign to read-only storage` points to the reassignment. Restore `let`, then pass `"200"` in quotes. This time the function expects an `int` and receives a `string`. Making a variable mutable doesn't change its type.

## 2. Add up prices in a loop

The shop charges 350 cents to deliver an order under 5000 cents. An empty basket costs zero. Customers collecting their order can pass `delivery: 0`.

Save this example separately as `learn-totals-test.te`. The `test` block calls the function with different inputs. The [`expect`](/en/sdk/api/std/testing/#item-expect) function receives the actual value and [`toBe`](/en/sdk/api/std/testing/#item-Expectation.toBe) compares it with the expected one.

<<< @/../examples/learn-totals-test.te{te}

~~~sh
teyra test learn-totals-test.te
~~~

Every element of an `int[]` is an integer. For the empty array `[]`, the declaration of `empty` explicitly supplies the element type. The parameter `prices: &int[]` borrows the array for reading. That's why you can pass the same basket to `checkout` twice.

The `for` loop starts with `let i = 0`. Before each iteration it tests `i < prices.length`. If the condition holds, it adds `prices[i]` to the subtotal and increments the index. Here's the calculation for the two-item basket.

| Index `i` | Amount added | New `subtotal` |
| --- | --- | --- |
| 0 | 4500 | 4500 |
| 1 | 499 | 4999 |

At `i == 2` the loop stops before reading another element. For an empty array the body never runs.

## 3. Test the threshold

The comparisons `==` and `>=` produce a `bool`, either `true` or `false`. The operator `||` means “or”. If the basket is empty or the subtotal reaches 5000, `return` ends the function immediately. Otherwise the last line runs.

| Input | Result | Reason |
| --- | --- | --- |
| `[]` | 0 | Nothing to deliver |
| `[4500, 499]` | 5349 | Add 350 to 4999 |
| Same prices, `delivery: 0` | 4999 | Customer pickup |
| `[4500, 500]` | 5000 | The subtotal meets the threshold |

**Practice.** Replace `>=` with `>` and run the test. The final assertion will receive 5350. Restore `>=` and add a check just above the threshold with `expect(checkout([5001])).toBe(5001);`.

## Main only · Find the first invalid input

We assumed prices were nonnegative. When prices come from a file, it helps to point to the first invalid line. On Preview 6, use the indexed loop from the previous section. This example uses the `for … of` loop available on `main`.

<<< @/../examples/main/learn-indexed-test.te{te}

Run `teyra test learn-indexed-test.te`. The `entries()` method supplies an index and a price. Both values in `[index, price]` have type `int`. Indices start at zero, while users count lines from one. That's why the first negative price in `[4500, -10, -20]` gives `2`. Zero means every line passed. When you only need the value, use `for (const price of prices)`.

[Text, numbers, and collections](/en/book/text-and-collections/) · [Borrowing values](/en/book/ownership/) · [Updating a basket total automatically](/en/sdk/state/reactivity/)
