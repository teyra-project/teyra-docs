# Markdown, text and PDF

A message list can use a short text preview and visible links. A reader needs line positions. A PDF card may only need the first page. Separating these operations keeps document rasterization out of the scroll path.

## A note card

[parseMarkdown](/en/sdk/api/std/media/markdown/#item-parseMarkdown) produces blocks and inline runs. Use the same document to build search text, a link menu and a drawing plan.

<<< @/../examples/markdown-card-test.te{te}

The test measurer assigns each ASCII character half the font size. With 80 units available, `Read page` occupies 72. The word `two` wraps. In an app, measure the **whole candidate line** using the same font and units you draw with. Kerning, ligatures and combined characters affect the final width.

[layoutMarkdown](/en/sdk/api/std/media/rich_text/ui/#item-layoutMarkdown) returns positioned `lines` and `cells` along with the document height. Code preserves explicit line breaks. A single long word may exceed the column, so decide how to clip or scroll. Recompute layout when the font, type scale or available width changes.

## What the reader sees

Directives start disabled. Set `limits.directives` when parsing a document that supports spoilers. In `main` the collapsed layout uses the same document as [markdownPlainText](/en/sdk/api/std/media/markdown/#item-markdownPlainText) and [markdownLinks](/en/sdk/api/std/media/markdown/#item-markdownLinks). Revealing a spoiler affects layout. To navigate links in the revealed part, consult inline runs in the original blocks.

<<< @/../examples/main/markdown-preview-test.te{te}

For a concealed card in Preview 6, use `markdownPlainText`. The source still exists on the client. Spoilers affect presentation. Your application controls access to the data itself.

| [markdownLimits](/en/sdk/api/std/media/markdown/#item-markdownLimits) setting | Default ceiling |
| --- | ---: |
| `maxBytes` | 1,048,576 UTF-8 bytes |
| `maxBlocks` | 4,096 blocks |
| `maxInlines` | 16,384 inline runs across the document |
| `maxLinkBytes` | 2,048 UTF-8 bytes per destination |

In `main` text and link limits count UTF-8 bytes. A code block including the newline before the closing fence can take up to 256 KiB. [formatMarkdownCodeBlock](/en/sdk/api/std/media/markdown/#item-formatMarkdownCodeBlock) chooses a fence that survives markers inside the sample. Links accept `https://`, `mailto:` and `#fragments`. Decide which destinations your app may open. Raw HTML remains text. Image syntax returns an error.

## Font metrics

[textShapingBackend](/en/sdk/api/std/media/text_shaping/#item-textShapingBackend) maps OS names to engine families. On Linux and Windows, try [openTextShaper](/en/sdk/api/std/media/text_shaping/#item-openTextShaper) with the intended family. In `main` it needs Pango, PangoCairo and GObject.

1. Pass the full text and a size from 1 to 256 pixels to `measure`.
2. Convert pixel widths and heights to UI units. At scale 2, 144 pixels span 72 logical units.
3. Call `close`. Copies of that handle also close.

The [font map belongs to the current thread](https://docs.gtk.org/PangoCairo/type_func.FontMap.get_default.html). The adapter supplies [UTF-8 text](https://docs.gtk.org/Pango/method.Layout.set_text.html) and sets an [absolute size](https://docs.gtk.org/Pango/method.FontDescription.set_absolute_size.html). On Apple targets use host font metrics. For font weight and line height, see [UI themes](/en/sdk/ui/theme/).

## One page of pixels

Save the [two-page PDF](/examples/assets/two-page-rgb.pdf) at `examples/assets/two-page-rgb.pdf`. The first page is red and the second green. Index 1 selects the second. Four RGBA8 pixels take exactly 16 output bytes.

<<< @/../examples/providers/pdf-page-test.te{te}

[inspectPdf](/en/sdk/api/std/media/pdf/#item-inspectPdf) reports the number of pages and the selected page's size. [renderPdfPage](/en/sdk/api/std/media/pdf/#item-renderPdfPage) takes exact raster dimensions. For an aspect-preserving thumbnail use [previewPdfPage](/en/sdk/api/std/media/pdf/preview/#item-previewPdfPage) with a longest-edge limit. This operation caps input at 16 MiB, pages at 256, edge length at 8,192 pixels, area at 1,048,576 pixels and output at 4 MiB. Allow additional working memory for the decoder.

| Platform | How to check support |
| --- | --- |
| macOS and iOS | [pdfProviderStatus](/en/sdk/api/std/media/pdf/provider/#item-pdfProviderStatus) identifies CoreGraphics. |
| Linux and Windows | In `main` the same call probes all PDFium entry points used here. Point `TEYRA_PDFIUM_LIBRARY` at a trusted installed provider if needed. |
| Android | [pdfPreviewAvailable](/en/sdk/api/std/media/pdf/preview/#item-pdfPreviewAvailable) checks the preview service. Own the task on the UI thread. Cancellation releases the service and temporary files. |

Install the library before starting the program. If the host also uses [PDFium](https://pdfium.googlesource.com/pdfium/+/main/public/fpdfview.h), coordinate instance ownership and serialize calls. Synchronous page rendering can delay input. Keep finished thumbnails in a [bounded cache](/en/sdk/state/cache/).
