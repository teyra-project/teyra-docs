# Signatures, methods, and operators

A function signature includes its parameters and result type. Internal functions can infer the result from the body. At module boundaries, an explicit result type fixes the contract and is required when inference cannot establish a single public result.

Default parameters are trailing. Use a named argument such as `caption(name: "Ada")` to identify the parameter. The compiler selects an overload from the arguments and context. Explicit type arguments or parameter types resolve ambiguous calls.

## Methods and operators

Declare a method with `fn Type.method(...)`. The `self` parameter specifies access to the instance. `Self` is the owning type inside its methods. Custom types can define operators such as `operator +`. Their parameters follow the same ownership rules as other functions.

<<< @/../examples/functions-and-operators.te{te}

Write a function type as `fn(int): string`. Accept a callable through `callback: &fn(int): string` when the caller retains the callable.

[Interfaces](/en/book/interfaces/) · [Type computations](/en/book/programmable-types/)
