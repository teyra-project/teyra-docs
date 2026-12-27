# Routes and navigation

Declare a URL with [`route`](/en/sdk/api/std/router/#item-route), register the same object in the router and pass it to [`routeView`](/en/sdk/api/std/ui/router/#item-routeView). Two routes with identical paths have distinct open and parameter signals.

## Bind a screen to a route

**On `main`.** This library has two pages. `routesView` returns a `<Pages />` component that selects the deepest open route at render time. Before the first navigation it uses `otherwise`. `Book` reads its own route’s `id`.

<<< @/../examples/main/route-screens-test.te{te}

Save this as `pages-test.te` and run `teyra test pages-test.te`. The test inspects text nodes without opening a window. Opening a book on the left leaves the welcome screen on the right. Going back restores the catalog on the left. See [scopes](/en/sdk/state/scopes/) and [nested screens](/en/sdk/api/std/ui/router/#item-Outlet).

## Check an incoming link

`:id<uint>` constrains the parameter’s spelling. A match still gives you a string. Passing `true` requires the entire path to match, so an additional `/reviews` segment fails.

<<< @/../examples/route-links-test.te{te}

Use `parseLocation` for single values. The final test shows it rejecting two `tag` keys. [`parseQueryLocation`](/en/sdk/api/std/router/#item-parseQueryLocation) preserves both values and distinguishes a bare `?flag` from an empty `?empty=`. Check these cases when restoring filter links.

## Attach a stack to the app

This program works on Preview and `main`. `applicationNavigation()` connects the stack to the window host and `renderContent()` builds its content. For a standalone stack call `start()`. Keep the stack alive across renders.

<<< @/../examples/router.te{te}

The click handler receives the outcome later. `Ok(false)` means the navigation did not happen and `Err` carries the error. In an async function use `await stack.push(url)`. Use `replace` after sign-in to keep the login screen out of back history.

## Preserve scroll position on return

Two visits to one URL can show different sections of the same list. When building your own scroller, key saved offsets by [`currentEntryId`](/en/sdk/api/std/router/#item-Router.currentEntryId). To keep separate tab histories, use [`bottomTabsNavigator`](/en/sdk/api/std/ui/router/#item-bottomTabsNavigator) or `topTabsNavigator`. On a device, try both the back gesture and system Back while a tab is selected.
