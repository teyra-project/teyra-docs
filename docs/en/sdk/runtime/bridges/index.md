# Objective-C, COM and WinRT

When a library returns an object, answer two questions before the first call. Which reference do you own? On which thread should you release it? A mistake can surface much later, when closing a window or reentering a handler.

## Apple · from `alloc` to a string

**For main on macOS.** Create an empty `NSMutableString` and return a Teyra string. The zero-argument methods match the chosen selectors. Use the owner thread. Observe the platform's UI thread requirements for interface objects.

<<< @/../examples/main/providers/interop-apple.te{te}

1. `appleClass` finds a class in the specified library. `allocateClassObject` takes ownership of the `alloc` result.
2. Sending `init` through `initializeObject` transfers the original reference to the initializer. It can return another object or `nil`. After dispatch, the old handle and all its aliases are closed. The first `defer` covers failures before dispatch.
3. On success, read the text through the new handle. `asText` copies the contents, so the returned string survives `initialized.close()`.

The method family determines whether a result comes with a retained reference. For `new`, `alloc`, `copy` and `mutableCopy` the adapter adopts the existing reference. The selector `copyingDescription` falls outside the `copy` family because the next letter is lowercase. See [Clang method families](https://clang.llvm.org/docs/AutomaticReferenceCounting.html#method-families). When using `unsafe`, check the selector, argument and result types, and ownership contract yourself.

[Apple messages and blocks](/en/sdk/api/std/interop/apple/) · [Callback lifetime](/en/book/native/)

## Windows · GUIDs and COM ownership

**In main.** For IID `00000036-0000-0000-C000-000000000046`, combine the final two groups. `toBytes` writes the first three fields least significant byte first and the final eight bytes in printed order. You can test this layout without starting Windows.

<<< @/../examples/main/interop-guid-test.te{te}

[`adoptCom`](/en/sdk/api/std/interop/foreign/#item-adoptCom) takes an interface reference you already own. Copies of the wrapper share it. Calling `release` closes it for all copies. A successful `queryInterface` yields a separate reference. Schedule a separate `release` for that reference. Before invoking a vtable method directly, check the IID, slot, signature and output storage size.

## Windows · empty strings and closed handles

**For main on Windows.** On a thread you initialize yourself, pair each successful `roInitialize` with one `roUninitialize`. This example releases the string first, then uninitializes WinRT on the thread.

<<< @/../examples/main/interop-winrt.te{te}

An [HSTRING](https://learn.microsoft.com/en-us/windows/win32/winrt/hstring) carries a length. The whole string `"A\0🌱Z"` should come back. For `""` a null pointer is valid. After an explicit `close()`, `text()` returns an error even for an empty string.

## Wait for an operation

| [WinRtAsync](/en/sdk/api/std/interop/winrt/) method | When the deadline expires |
| --- | --- |
| `wait(ms)` | Returns an error. You can keep observing the operation |
| `waitForCompletion(ms)` | Requests cancellation and returns an error |

Both methods block the caller. Avoid waiting on the thread that needs to complete the operation. The timeout is 0 to 600,000 milliseconds. A zero timeout checks status without sleeping. In main the wait checks a monotonic clock on wakeup. After success, read the result with the method for the concrete type. `close` closes the operation. Release the original COM reference separately.
