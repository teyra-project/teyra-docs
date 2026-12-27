# Borrows in calls and tasks

A function can return before the last read of its argument. It might store a reference in the caller's record, or an async operation might need the argument after a wait. To choose a parameter type, trace where the reference will live and when access through it will end.

## Update a global counter

Save this program as `scoped-global.te` and run `teyra run scoped-global.te --memory-check`.

<<< @/../examples/scoped-global.te{te}

The result is `8`. The global `total` starts at `3`. Inside the synchronous function `update`, all writes go through `loan: &mut int`. The first operation adds `3` and `addTwo(loan)` adds another `2`. Once `update` returns, `main` can read `total` directly again.

Insert `print(total);` before `addTwo(loan);` and run `teyra check scoped-global.te`. The message `cannot read a global while its scoped exclusive reference is active` points to a second path to the counter. To inspect the intermediate value of `6`, pass `loan` itself to `print`.

All calls share the global value. If each test or session needs its own counter, pass local state or use [reactive scopes](/en/sdk/state/scopes/).

## Store a reference in the caller's record

The function `pointTo` returns no value. Even so, after the call there is a reader for `saved` in the field `caption.text`.

<<< @/../examples/borrow-link-test.te{te}

~~~bash
teyra test borrow-link-test.te --memory-check
~~~

1. The field `text: &string` initially refers to `"Draft"`.
2. The parameter `caption: &mut Caption` lets the function replace the reference stored in the field. The parameter `text: &string` supplies the new source. The next read gives `"Saved"`.
3. After the last read through `caption`, the source variable can be assigned `"Archived"`.

Move `saved = "Archived";` immediately after the call to `pointTo` and rerun the test. Compilation stops before the test runs. The next `expect` still needs the reference to `saved`. If the caption should preserve an earlier value while the source changes, give it its own string.

## Borrow a callback for two calls

A synchronous callback can run several times during a single borrow. Save the test as `borrow-action-test.te`.

<<< @/../examples/borrow-action-test.te{te}

~~~bash
teyra test borrow-action-test.te --memory-check
~~~

The type `&fn(): void` is a reference to a function that takes no arguments and returns no value. Both calls inside `repeat` occur before it returns. The lambda captures `counter: &mut int`, so the first addition changes `total` to `3` and the second to `6`.

Add `expect(total).toBe(0);` between the declaration of `counter` and the call to `repeat`. Even checking the initial value reads the owner through another path. Move the check above the reference declaration.

## Await a lambda that captures a reference

An async function can keep an owner in its task frame while suspended. Here a local lambda updates the owner through a single captured reference.

<<< @/../examples/scoped-async-borrow.te{te}

Run `teyra run scoped-async-borrow.te --memory-check`.

~~~text
11
11
~~~

The two `await` expressions serve different purposes. The inner one waits for [`sleep(0)`](/en/sdk/api/std/tasks/#item-sleep) before writing through `view`. The outer one immediately awaits the lambda call. The program prints the number returned by the lambda and then the value of the owner `count`. Both equal `11`.

Store the lambda call in `const pending` without the outer `await`, then add `const updated = await pending;` before the first `print`. Running `teyra check scoped-async-borrow.te` rejects this change. The captured reference no longer belongs to an immediately awaited call.

## When you need to wait later

You need the length of a label twice. The first answer can be awaited immediately. For the second request, keep the pending operation, change the label on screen and only then read the answer.

<<< @/../examples/borrow-job-test.te{te}

~~~bash
teyra test borrow-job-test.te --memory-check
~~~

| Expression | What the task holds | What to check |
| --- | --- | --- |
| `await measure(label)` | An `&string` for the duration of the immediate await | The length of `"Ready"` is `5` |
| `const pending = measureCopy(label)` | Its own `string` value | The caller holds a [`Future<int>`](/en/sdk/api/std/tasks/#item-Future) |
| `await pending` | The task uses the earlier value `"Packed"` | The result is `6` even though the current label is `"Sent"` |

**Exercise.** Split the first `await` in the test into two statements, `const future = measure(label);` and `const first = await future;`. The compiler reports `async borrowed parameters require a direct immediate await`. Waiting on the next line is already too late. Restore the direct await or pass an owned value as in the second call.

[Waiting and cancellation](/en/book/async/) · [Task groups](/en/book/tasks/) · [References to fields and elements](/en/book/references/)
