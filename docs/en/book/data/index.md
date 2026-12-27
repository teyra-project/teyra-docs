# Records, variants, and generics

An order is either being prepared or has been handed to the carrier. In the second case the customer needs a tracking number. Two independent variables, `shipped: bool` and `tracking: string | null`, would let us mark an order as shipped and forget the number. Let's make a tracking string a required part of every shipped order.

## 1. Attach data to a state

Save this example as `data.te` and run `teyra run data.te`. It prints `Tracking: AB123`.

<<< @/../examples/data.te{te}

Read the construction in `main` from the inside out.

| Expression | Type | Meaning |
| --- | --- | --- |
| `"AB123"` | `string` | Tracking number |
| `Delivery.Shipped("AB123")` | `Delivery` | The variant that carries a number |
| `new Box<Delivery> { value: … }` | `Box<Delivery>` | A record with one field, `value` |
| `&shipment.value` | `&Delivery` | Read-only reference to that field |
| `describe(&shipment.value)` | `string` | A label for the customer |

A `struct` declares the fields every instance has. In `Box<T>` the field is `value`. The letter `T` stands for a type parameter. In `Box<Delivery>` it stands for `Delivery`, and in `Box<int>` it stands for `int`. The keyword `new` constructs an instance and associates values with named fields.

An `enum` lists the variants a value can take. `Delivery.Pending` needs no data. `Delivery.Shipped` requires a `string`. The type checks that you supply a string. If the carrier requires exactly two letters followed by three digits, you'll need a separate check for the contents.

## 2. Produce a label

The function `describe(delivery: &Delivery): string` reads the state. Each arm of `match &delivery` begins with a pattern. When `Delivery.Shipped(tracking)` matches, the name `tracking` gives access to the string inside that variant. It's only in scope in that arm. Both arms produce a `string`, so the function can return the result directly.

In `main`, replace `Delivery.Shipped("AB123")` with `Delivery.Pending`. The output becomes `Preparing order`. You changed the entire state by replacing one value.

## 3. Handle a return

Suppose the carrier returns a parcel to the warehouse. Add a comma after `Shipped(string)` and a variant called `Returned(string)`. Run `teyra check data.te`. The compiler points to `match` with the diagnostic `non-exhaustive match`. You haven't decided how to label a return yet. Listing the variants explicitly helps you find each place that needs a new decision.

Here's a complete version with a test. Save it separately as `learn-shipments-test.te`.

<<< @/../examples/learn-shipments-test.te{te}

~~~sh
teyra test learn-shipments-test.te
~~~

In `label`, the variant determines what the string means. A tracking number produces `Tracking: AB123` and a reason for a return produces `Return: damaged`. In a template string delimited by backticks, `${reason}` inserts the value of the variable.

## 4. Return a reference to a field

The method `Box<T>.view(self: &Self): &T` is written once for every `T`. In `outgoing.view()` the receiver `self` refers to `outgoing`, `Self` means `Box<Delivery>`, and the result is an `&Delivery`. The `label` function can read it directly. Calling `view` leaves the field with its owner. The reference cannot outlive the record.

The test also contains a `Box<int>`. Its `count.value` has type `int`. A call to `label(count.view())` would violate the `&Delivery` requirement. The same container definition preserves the precise type of its contents at each use.

**Practice.** In the original `data.te`, keep the new `Returned` variant and add the arm `Delivery.Returned(reason) => "Return: " + reason,` and construct `Delivery.Returned("damaged")`. Compare the output with the test. An optional note on the parcel could use `string | null`. What data would you put in a separate variant for a pickup point that requires an address and a collection code?

[Patterns and narrowing](/en/book/patterns/) · [Ownership](/en/book/ownership/) · [Generics](/en/book/programmable-types/)
