# Accessibility and focus

Give each interactive element a stable key and a meaningful name. For an icon button, “Save draft” tells the user what will happen. Attach accessibility metadata to the same key. The following models can run without a window.

## Check the tree and traversal order

The first button lacks a name. Assert the [rule ID](/en/sdk/api/std/ui/accessibility/#item-accessibilityRuleLabelMissing) so the test survives a change to diagnostic text. In the second test Preview gets focus first even though it was added last.

<<< @/../examples/accessibility-audit-test.te{te}

Set `parent` for nested elements. [`audit()`](/en/sdk/api/std/ui/accessibility/#item-AccessibilityTree.audit) detects missing parents, cycles and focus order conflicts. If a control already provides a `SemanticState`, associate it with its key using `attachState`.

## Restore focus on dismissal

Button 5 opens a filter dialog. Option 11 is disabled, so focus moves from 10 straight to 12. From there a confirmation opens. The inner dialog must close first.

<<< @/../examples/focus-stack-test.te{te}

Save the second file as `focus-test.te` and run `teyra test focus-test.te`. Each `push` returns a layer ticket. `pop` accepts the top ticket and returns the key to restore. Pass a nonzero key to [`requestFocus`](/en/sdk/api/std/ui/#item-requestFocus) once that control is visible again.

## Connect the model to the host

- When drawing a custom control, register its key and call [`applySemantics`](/en/sdk/api/std/ui/semantics/#item-applySemantics) in the same frame. `Ok(false)` indicates that the OS bridge is unavailable.
- For background progress, update a single [`LiveRegionQueue`](/en/sdk/api/std/ui/accessibility/#item-LiveRegionQueue) message with a stable key and coalescing enabled. Assertive messages take precedence.
- Navigate the app with a keyboard and a screen reader. Verify button names, focus restoration and that errors are announced only when state changes.

See also [theme contrast](/en/sdk/ui/theme/) and [dialogs](/en/sdk/ui/dialogs/).
