# Configuration and data formats

`std/config`, `std/data` · SDK formats.

`loadText` parses input in the selected format. `ConfigDocument` provides typed readers such as `getInteger`, `getString`, and `getBoolean`.

<<< @/../examples/configuration.te{te}

For multiple sources, define merge order and validate the resulting document. Modules including `std/data/toml`, `std/data/ini`, `std/data/yaml`, `std/data/csv`, `std/data/xml`, `std/data/cbor`, and `std/data/messagepack` describe individual formats and their limits.

[std/config API](/en/sdk/api/std/config/) · [Data and formats](/en/sdk/api/#group-data)

## Resolve precedence for a port

A single TOML document can contain both a literal `"web.port"` key and a `port` key in a `web` table. `getInteger("web.port")` looks inside the table. Pass `["web.port"]` to `getPath` when the dot belongs to the name.

<<< @/../examples/config-layers-test.te{te}

The table's port changes from 80 to 8080. The test gets `APP_PORT` from an explicit array so it runs independently of the host environment. An application can build that snapshot using `readProcessEnvironment` or the [`.env` parser](/en/sdk/api/std/config/dotenv/). Text such as `$NAME` stays literal in that file.

Before starting the server, use `validate` to check required keys and types, then check the port range in application code. For a diagnostic view, pass **key names** to `redacted`. Here `token` hides the nested value while the original document stays available to the app.

**Try it.** Substitute `"local"` for `"8080"`. The `Integer` binding rejects that input while applying the overlay. Inspect `error.rule` and `error.key` to locate the problem.
