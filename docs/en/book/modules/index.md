# Modules and assets

Each `.te` file is a module. Other modules can use declarations marked `export` and explicitly re-exported names. Local imports start with `./` or `../`. SDK imports use `std/`.

## Split a program across two files

Create `src/message.te` with one exported function.

<<< @/../examples/modules/message.te{te}

In `src/main.te`, import the names used by the program.

<<< @/../examples/modules/main.te{te}

An `index.te` module makes a convenient public package boundary. It can re-export names with `export { greeting } from "./message";`.

The Teyra standard library follows the same layout. For example, `std/text/index.te` implements the `std/text` import.

## Platform differences

Use a plain `.te` file for shared code. When a platform needs a different implementation, the compiler selects the matching platform file, such as `device.macos.te` or `device.ios.te`. Keep a plain import in the rest of the application. Use `native/` packages and `@cfg` for the code that directly depends on a particular SDK.
