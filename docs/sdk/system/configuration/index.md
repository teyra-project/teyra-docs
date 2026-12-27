# Конфигурация и форматы данных

`std/config`, `std/data` · Форматы в SDK.

`loadText` разбирает текст с указанием формата. `ConfigDocument` предоставляет типизированные чтения, например `getInteger`, `getString` и `getBoolean`.

<<< @/../examples/configuration.te{te}

Для нескольких источников задайте порядок применения и проверьте итоговую конфигурацию. Модули `std/data/toml`, `std/data/ini`, `std/data/yaml`, `std/data/csv`, `std/data/xml`, `std/data/cbor` и `std/data/messagepack` описывают отдельные форматы и их пределы.

[API std/config](/sdk/api/std/config/) · [Данные и форматы](/sdk/api/#group-data)
