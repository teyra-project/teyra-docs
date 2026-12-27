# Dialogs and menus

`std/ui` · Desktop and mobile hosts.

Declare a `Dialog` directly in the JSX tree alongside its trigger. The model controls `open`. Use `onDismiss` to clear that state when the host dismisses the dialog.

<<< @/../examples/dialog.te{te}

## Anchor a menu

Supply an `anchorKey` or `anchorPoint` for a floating panel. `placement` controls where an unanchored panel appears. `modal={false}` leaves the surrounding view interactive. Provide a standard open action for keyboard and touch users.

## Open a sheet with two stops

**On `main`.** Keep [`bottomSheetState`](/en/sdk/api/std/ui/kit/bottom_sheet/#item-bottomSheetState) across renders. `open()` selects the first height and `open(1)` the second. The button in `footer` stays available as content scrolls.

<<< @/../examples/main/bottom-sheet-test.te{te}

The test supplies a height of 640 and disables motion in a local theme to read the final geometry immediately. A running app gets the available area from the window. Use increasing `snapPoints` in (0, 1]. At the final stop the sheet hands scrolling to nested content. Supply either JSX children or a `content` callback when a [virtual list](/en/sdk/ui/lists/) needs the available height.
