# Dialogs and menus

`std/ui` · Desktop and mobile hosts.

Declare a `Dialog` directly in the JSX tree alongside its trigger. The model controls `open`. Use `onDismiss` to clear that state when the host dismisses the dialog.

<<< @/../examples/dialog.te{te}

## Anchor a menu

Supply an `anchorKey` or `anchorPoint` for a floating panel. `placement` controls where an unanchored panel appears. `modal={false}` leaves the surrounding view interactive. Provide a standard open action for keyboard and touch users.
