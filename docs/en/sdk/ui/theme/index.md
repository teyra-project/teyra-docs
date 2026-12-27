# Theme and context

`std/ui`, `std/ui/theme` · Shared SDK.

A `Theme` defines colors, spacing, margins, typography, shapes, motion, and control styles. Wrap a subtree in `ThemeProvider`. Standard components read their default properties from it.

<<< @/../examples/theme.te{te}

## Match the window appearance

[`currentUiAppearance()`](/en/sdk/api/std/ui/#item-currentUiAppearance) returns `UiAppearance`. Map `Light` and `Dark` to `KitAppearance.Light` and `KitAppearance.Dark` from `std/ui/theme` before calling [`themeForAppearance`](/en/sdk/api/std/ui/theme/#item-themeForAppearance). Choose a fallback for `Unknown`, for instance when testing without a window. Supply `highContrast: bool` separately.

## Change a color and keep the reader’s text size

A reader has chosen 20-point text. How can a warning change color while keeping their preferences? A nested `ThemeProvider` installs the entire theme you give it. Start with the parent’s `currentTheme()` and apply [`themeWith`](/en/sdk/api/std/ui/theme/#item-themeWith). Pass the result to `ThemeProvider` or build the node inside `withTheme` as in this test.

<<< @/../examples/ui-lesson-theme-test.te{te}

The test falls back to the dark palette for `Unknown`. The first `themeWith` call changes only `text`, using the chosen palette’s `warning` color. The label takes the parent’s `body` size and a scale of 1.25, yielding 25 points. The second call replaces **all of** `typography`. The new `ThemeTypography` sets only `caption`, so `body` returns to 16. To change a single caption, set `size` directly on its `Text`.

| Property | Default when omitted |
| --- | --- |
| `Text` size | `typography.body`. For a heading, set `size={theme.typography.heading ?? theme.typography.body}`. |
| `Button` size | First available value from `button.size`, `typography.label` and `typography.body`. |
| `Button` padding | `button.padding`, then `spacing.padding`, then 10 points. |

Pass the base size in JSX. `Text` and `Button` already multiply it by `typography.scale` and the active [`withUiTextScale`](/en/sdk/api/std/ui/#item-withUiTextScale) factor. An inner call replaces the previous local factor. Passing `size={uiTextSize(20.0)}` here would apply scaling twice and produce 31.25.

## Measure the resulting heading

**On `main`.** Import `style` from `std/ui/styles`. Define the size, font weight, letter spacing and minimum line height together. `theme.text` resolves where the node is built, so one stylesheet can serve different providers.

<<< @/../examples/main/type-scale-test.te{te}

Save as `type-scale-test.te` and run `teyra test type-scale-test.te`. Two factors of 1.25 and 1.5 take the base size from 16 to 30. This makes `1.25em` equal 37.5 and `-0.025em` equal −0.75. Weight stays at 650. Integer weights range from 100 to 900. Available faces depend on the font. With `fontWeight={400}` an inherited `bold={true}` promotes the weight to 700. For regular text in that theme also set `bold={false}`.

For custom drawing, use the same [`styleFlags`](/en/sdk/api/std/ui/#item-styleFlags) in [`measureStyled`](/en/sdk/api/std/ui/#item-measureStyled) and `styledText`. The font’s natural height can exceed the requested minimum.

## Check contrast before opening a window

A successful `auditContrast` means the check ran. The report contains any violations. This broken theme uses identical colors for text and surface. The test catches it without comparing screenshots.

<<< @/../examples/theme-contrast-test.te{te}

[`failures()`](/en/sdk/api/std/ui/theme/#item-ThemeContrastReport.failures) lists the pairs to fix. Check custom color pairs directly with `contrastPasses`. The built-in report covers eight predefined combinations.
