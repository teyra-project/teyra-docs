# Macros and generated declarations

An expression macro defines a template with parameters such as `value: expr`. A call with `!` passes syntax. The expanded expression undergoes the normal type and ownership checks. Substituting a parameter twice means its argument expression runs twice.

A token macro defines rules with captures such as `$name:expr`, `$name:type`, or `$name:ident`. The compiler matches an input rule and checks the expanded result.

<<< @/../examples/checked-macros.te{te}

## Types and items

Type templates accept type fragments. Item macros use `items { … }` to emit regular structures, methods, or functions. The resulting declarations still undergo name resolution and access checks. `record!{…}` from `std/records` is a ready-made item macro.

`@derive(Schema)` generates metadata and codecs for typed JSON. Use `@rename`, `@optional`, and field constraints when a wire schema needs a contract separate from the memory layout.

[std/records API](/en/sdk/api/std/records/) · [std/schema API](/en/sdk/api/std/schema/)

## Generate a record

<<< @/../examples/generated-items.te{te}

## Codecs from a schema

<<< @/../examples/schema-codecs.te{te}
