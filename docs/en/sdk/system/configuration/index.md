# Configuration and data formats

`std/config`, `std/data` · SDK formats.

`loadText` parses input in the selected format. `ConfigDocument` provides typed readers such as `getInteger`, `getString`, and `getBoolean`.

<<< @/../examples/configuration.te{te}

For multiple sources, define merge order and validate the resulting document. Modules including `std/data/toml`, `std/data/ini`, `std/data/yaml`, `std/data/csv`, `std/data/xml`, `std/data/cbor`, and `std/data/messagepack` describe individual formats and their limits.

[std/config API](/en/sdk/api/std/config/) · [Data and formats](/en/sdk/api/#group-data)
