# Interfaces and dyn

An interface describes available fields and methods. A value with the required shape satisfies the contract. A bound such as `T: Interface` specializes a function statically. An intersection requires the operations from every listed interface.

Use `dyn Interface` when concrete types vary at runtime. The contract determines which fields and methods are visible. An owned `dyn` carries its value. An `&dyn Interface` parameter borrows it, and `&mut dyn Interface` can update exposed fields and call mutable methods.

<<< @/../examples/dynamic-interfaces.te{te}

An interface field marked `readonly` gives read access through the contract. Checked conversions and exact identity tests are in `std/types`.

[std/types API](/en/sdk/api/std/types/)

## A checked reference to a concrete type

<<< @/../examples/native-type-query.te{te}
