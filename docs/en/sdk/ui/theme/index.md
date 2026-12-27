# Theme and context

`std/ui`, `std/ui/theme` · Shared SDK.

A `Theme` defines colors, spacing, margins, typography, shapes, motion, and control styles. Wrap a subtree in `ThemeProvider`. Standard components read their default properties from it.

<<< @/../examples/theme.te{te}

## Match the window appearance

Pass the appearance and high-contrast preference to `themeForAppearance`. Read `currentTheme()` inside a custom widget. Use a nested provider to theme one branch independently. Explicit component properties take precedence over theme defaults.

Store the user's theme choice in the model. Use a [scope](/en/sdk/state/scopes/) to isolate separate instances of business state.
