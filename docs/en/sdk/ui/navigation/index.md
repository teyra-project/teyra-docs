# Routes and navigation

`std/router`, `std/ui/router` · Shared route model and application stack hosts.

Declare routes with `route`, assemble them with `routerFromRoutes`, and assign each screen with `routeView`. Use `routesView` to switch content based on the active route.

## Attach a stack to the app

`applicationNavigation()` and `renderContent()` wire the stack into the application lifecycle. Use `stack.push("/profile")` to open the next screen and `stack.back()` to return. These operations return a future containing the result.

<<< @/../examples/router.te{te}

On mobile, test the system Back button, back gesture, and app bar through the generated host. `bottomTabsNavigator` and `topTabsNavigator` provide tabs with separate stacks.
