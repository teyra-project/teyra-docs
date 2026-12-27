# JSON and schemas

A port setting has three outcomes. A missing key selects 8080. An integer must pass a range check. Any other value, including an explicit `null`, calls for a diagnostic.

## When the reason matters

[parse](/en/sdk/api/std/json/#item-parse) checks the input syntax. Then [Json.get](/en/sdk/api/std/json/#item-Json.get) returns `Result<Json, JsonAccessError>`. The `MissingKey` branch distinguishes an empty object from a top-level array or string.

<<< @/../examples/config.te{te}

| Input | Outcome |
| --- | --- |
| `{}` | Port 8080 |
| `{"port":9000}` | Port 9000 |
| `{"port":0}` | Range error |
| `{"port":null}` | Type error |
| `[]` | Invalid configuration shape |

## Default values

`getOrNull` treats a missing key and a lookup on a non-object alike. Explicit `Json.Null` remains an enum case. Use `intOr` for an optional counter when a type error may take the same fallback. A stored zero survives the lookup.

<<< @/../examples/json-lookup-test.te{te}

[asInt](/en/sdk/api/std/json/#item-Json.asInt) also checks the spelling. The token `1.0` has a fractional part and fails even though its mathematical value equals one.

## Large integer IDs

**In main.** To read a signed 64-bit identifier, call [asI64](/en/sdk/api/std/json/#item-Json.asI64) directly. JSON keeps the original spelling until conversion. The odd value below lies beyond the range where a double represents every integer. If an upstream service already rounded it, the decoder cannot restore its low bit. Agree on a string format when the sender cannot preserve large numbers.

<<< @/../examples/main/json-integer-test.te{te}

## When you know the structure

Derive a response schema from the type. The `@rename` attribute maps the external key `display_name` to the field `name`. After decoding, consumers access `Profile` fields directly. Check application constraints, such as the allowed visit count, at this boundary.

<<< @/../examples/schema-codecs.te{te}

[JSON operations](/en/sdk/api/std/json/) · [Schema codecs](/en/sdk/api/std/schema/) · [Handling errors](/en/book/errors/)

## Partial updates

An order editor might submit only the quantity. `schemaOf<Delivery>().partial()` makes root fields optional. If an address is supplied, the complete `Address` record must validate. A city without a street fails in this test.

<<< @/../examples/schema-patch-test.te{te}

The second test builds a schema at runtime. A note can have three distinct states.

| JSON | Possible handler action |
| --- | --- |
| `{}` | Keep the old note |
| `{"note":null}` | Clear it |
| `{"note":"gift"}` | Store the supplied text |

`optional()` allows omission and `nullable()` allows an explicit `null`. Validation accepts these inputs. The handler chooses the action and updates the record. By default a schema built with `SchemaValue.object()` rejects extra fields.

## Receiving extra properties

When a service sends a large tree and you need a small part, [`project<T>`](/en/sdk/api/std/schema/#item-project) permits extra keys at every level. Known fields are still checked. For an update request, a strict schema often helps surface typos.

The runtime [`SchemaValue`](/en/sdk/api/std/schema_value/) supports a subset of JSON Schema. See its methods for specific constraints. Distinguish `UnsupportedKeyword` while loading a contract from a failure to validate an input document.
