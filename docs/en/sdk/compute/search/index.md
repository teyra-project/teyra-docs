# Searching notes

[`FullTextIndex`](/en/sdk/api/std/search/#item-FullTextIndex) associates numeric IDs with text. Keep the notes wherever you like and look up each search hit by its `document` field.

<<< @/../examples/search-index-test.te{te}

## Express a query

| `SearchQuery` field | Match |
| --- | --- |
| `terms: ["sky", "night"]` | Either term by default. `SearchMatchMode.All` requires every criterion. |
| `phrase: "night sky"` | Adjacent words in this order. “Sky at night” fails this test. |
| `substring: "igh"` | A fragment of the text. |
| `terms: ["nigth"], fuzzy: 2` | A typo in “night”. Swapping two adjacent letters costs two edits here. |

The index lowercases text. ASCII separators split words, while `_` remains part of a word. The tokenizer keeps all code units from 128 up inside tokens. For typographic punctuation or stemming, normalize text consistently before indexing and querying.

## Read the results

Higher `score` comes first. Ties use ascending document ID, so the second query yields `7` before `12`. A query returns up to ten entries by default. `defaultLimits()` bounds the query, including a `maxFuzzyDistance` of four. Exceeding those bounds returns an error.

To compare two strings without an index, supply a cutoff to [`levenshtein`](/en/sdk/api/std/search/#item-levenshtein). A result of `maxDistance + 1` signals an exceeded budget. It cannot tell you the exact distance beyond that point.
