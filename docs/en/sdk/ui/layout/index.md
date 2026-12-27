# Flex, grids, and sizing

`std/ui`, `std/ui/layout`, `std/ui/kit/controls` · Desktop and mobile hosts.

`Column` lays out children vertically and `Row` horizontally. `flex` assigns a share of remaining space, `gap` sets the space between children, and `padding` sets space inside the container. Sizes use logical units. Use `fitWidth` for a small container that should fit its content.

## Show a sidebar when the window is wide

`currentUiViewport()` reads the viewport from the current tree's context. It can return `null` outside a host or when a test constructs a component in isolation.

<<< @/../examples/layout.te{te}

## Arrange cards in a grid

The UI Kit's `Grid` and `SimpleGrid` accept a column count. Choose the count from the viewport for an adaptive grid.

<<< @/../examples/grid.te{te}

Custom layout can use `Length.Points`, `Length.Percent`, and `Length.Auto` from `std/ui/layout`. A percentage needs a definite parent size on the corresponding axis.

## Express responsive behavior in a style

**On main.** [A `style` rule](/en/sdk/std/ui/styles/) can respond to window and container sizes. The card takes half the width on a large display. Below a window width of 640 it fills the available space. When the card sits in a narrow column, padding shrinks independently of the window width.

<<< @/../examples/main/responsive-card-test.te{te}

| Syntax | Reference |
| --- | --- |
| `@media (width < 640px)` | Window width. Exactly 640 excludes the rule. |
| `@container (width <= 300px)` | Container width. Exactly 300 includes the rule. |
| `fill` and `fit` | Occupy available space or size to content. |
| `50%` | Half the parent size on this axis. |
| `0.5em` and `1rem` | Half the local font size and one base font size, respectively. |
| `pill` | Corner rounding based on element size. |

The constructed node stores `50%` as `50.0` until layout determines the actual width. The test inspects the percentage and pending rules separately from the already resolved button padding. Try the card in a wide window, a narrow window and a narrow sidebar of a wide window to check its final position.

## When to compute layout yourself

Start with `Row`, `Column` and styles. For custom geometry, [`resolveLength`](/en/sdk/std/ui/layout/#item-resolveLength) distinguishes points, `Auto` and percentages with no known basis. Carry `PercentIndefinite` forward until the next measurement stage when necessary. Substituting zero can make content disappear.

Use a [layout session](/en/sdk/std/ui/layout/tree/) for repeated passes over a tree. If `commitLayoutTreeSession` fails, `layoutTreeSessionSnapshot` still provides the previous successful layout.

## Choose columns after safe area insets

[`std/mobile_navigation_layout`](/en/sdk/std/mobile_navigation_layout/) provides a tablet navigation policy. Subtract two insets of 12 from a viewport width of 720 to get 696. A second column needs 700. A window width of 724 is enough.

<<< @/../examples/mobile-columns-test.te{te}

The numbers describe two test configurations. In an application supply current window metrics and insets from the host. Keep the selected tab and its stack through rotation. If tab membership or order changes, `preservesSelection` returns `false`. Android also supports [tab snapshots and Back handling](/en/sdk/std/mobile_android_navigation/).
