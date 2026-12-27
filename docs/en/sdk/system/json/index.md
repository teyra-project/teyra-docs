# JSON and schemas

`std/json`, `std/schema` · Shared library.

`parse` turns a string into `Json`. Validate the response shape at the application boundary. Methods such as `asInt` give typed results, and `getOrNull` represents a missing key.

<<< @/../examples/config.te{te}

## Decode into an application type

Use `std/schema.parse<T>` for a recurring network or file format. Apply domain constraints, financial bounds, and authorization after decoding the shape. Use `stringify` from `std/json` to produce JSON.
