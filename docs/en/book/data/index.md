# Records, variants, and generics

`struct` defines a record. `new` constructs one, and the type parameter `T` allows the same structure to contain different kinds of values. An `enum` enumerates variants. A variant may carry data, such as a tracking number.

<<< @/../examples/data.te{te}

## A variant with data

`match &delivery` inspects a borrowed variant. `tracking` exists in the `Shipped` arm. Add `Returned` to the enum and the compiler will ask you to handle the new variant.

You can declare a method with syntax such as `fn Box<T>.get(self: &Self): T` when its implementation satisfies ownership rules. Use `T | null` for a simple optional field. When states carry different data, separate variants express the difference in the type.
