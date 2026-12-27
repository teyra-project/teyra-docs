# Theme and context

`std/ui`, `std/ui/theme` · Shared SDK.

A `Theme` defines colors, spacing, margins, typography, shapes, motion, and control styles. Wrap a subtree in `ThemeProvider`. Standard components read their default properties from it.

<<< @/../examples/theme.te{te}

## Match the window appearance

Pass the appearance and high-contrast preference to `themeForAppearance`. Read `currentTheme()` inside a custom widget. Use a nested provider to theme one branch independently. Explicit component properties take precedence over theme defaults.

Store the user's theme choice in the model. Use a [scope](/en/sdk/state/scopes/) to isolate separate instances of business state.

## Measure the resulting heading

**On `main`.** Import `style` from `std/ui/styles`. Define the size, font weight, letter spacing and minimum line height together. `theme.text` resolves where the node is built, so one stylesheet can serve different providers.

<<< @/../examples/main/type-scale-test.te{te}

Save as `type-scale-test.te` and run `teyra test type-scale-test.te`. Two factors of 1.25 and 1.5 take the base size from 16 to 30. This makes `1.25em` equal 37.5 and `-0.025em` equal −0.75. Weight stays at 650. Integer weights range from 100 to 900. Available faces depend on the font.

For custom drawing, use the same [`styleFlags`](/en/sdk/api/std/ui/#item-styleFlags) in [`measureStyled`](/en/sdk/api/std/ui/#item-measureStyled) and `styledText`. The font’s natural height can exceed the requested minimum.

## Check contrast before opening a window

A successful `auditContrast` means the check ran. The report contains any violations. This broken theme uses identical colors for text and surface. The test catches it without comparing screenshots.

<<< @/../examples/theme-contrast-test.te{te}

[`failures()`](/en/sdk/api/std/ui/theme/#item-ThemeContrastReport.failures) lists the pairs to fix. Check custom color pairs directly with `contrastPasses`. The built-in report covers eight predefined combinations.
