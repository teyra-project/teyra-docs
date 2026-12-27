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
