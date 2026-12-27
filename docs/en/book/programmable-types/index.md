# Generics and type computations

A type parameter `T` describes a family of types. A `const N: usize` parameter is a compile-time value. Supply parameters explicitly or let the compiler infer them from an argument. A fixed array `T[N]` retains its length in its type.

<<< @/../examples/const-generics.te{te}

## Compile-time type data

`typeof` obtains the type of a checked expression or function. `ReturnType`, `ParameterTypes`, `ParameterMode`, and `OverloadSignatures` query a callable. `Field`, `KeyOf`, `Pick`, `Omit`, `Partial`, and `Required` operate on fields. Field queries honor visibility.

A `TypeList<T>` exists at compile time. Use `TypePush`, `TypeMap`, `TypeReduce`, and `TypeAt` to build and read such lists. A conditional type `Condition ? A : B` materializes the selected branch. `TypeEquals` compares exact type identities, and `NativeType` exposes runtime identity through a descriptor.

<<< @/../examples/types-at-compile-time.te{te}

[std/types API](/en/sdk/api/std/types/) · [std/tuples API](/en/sdk/api/std/tuples/)
