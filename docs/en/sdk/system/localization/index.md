# Locales and messages

A document list displays both a modification date and a label such as “3 pages”. Use `std/intl` to format the date. Supply the word forms in a `MessageCatalog` and let `std/i18n/reactive` select the translation as the count or language changes.

::: info Version
These examples were tested with the `main` SDK. The published Preview may expose a different set of functions. The reference marks availability on each signature.
:::

## Dates and relative time

Specify a locale and a zone explicitly in tests and background jobs. In an interface, read [currentLocale](/en/sdk/api/std/time/local/#item-currentLocale) and [currentTimeZone](/en/sdk/api/std/time/local/#item-currentTimeZone) from the active model scope.

<<< @/../examples/main/locale-test.te{te}

Configure the formatter once and reuse it for each row. If a unit comes from a file, use `tryFormat` to surface mistakes. In this example `format` returns an empty label for an invalid unit. For individual styling, use [formatToParts](/en/sdk/api/std/intl/#item-DateTimeFormat.formatToParts).

## Two inputs to one label

Populate the catalog before creating the translator. A single label reacts first to a quantity change and then to a language change. For `ru-RU` the translator finds the Russian message and replaces `{count}`.

<<< @/../examples/main/messages-test.te{te}

**Try it.** After the last assertion set `count.value = 11` and then `count.value = 21`. Expect “11 страниц” and “21 страница”. Use the same `label` for both assertions.

[Catalogs and plurals](/en/sdk/api/std/i18n/) · [Reactive translation](/en/sdk/api/std/i18n/reactive/) · [Formatters](/en/sdk/api/std/intl/)
