# Values and functions

`const` fixes a binding. Use `let` when you need to assign a new value. Teyra normally infers a local variable's type from its initializer. A colon following a parameter name introduces its type.

<<< @/../examples/basics.te{te}

`discounted` demonstrates a default parameter and the expression body `=>`. Use a block body and `return` to run multiple statements.

## Collections

`T[]` stores elements of a single type. The `&Task[]` parameter borrows an existing array for reading. The following pipeline filters unfinished tasks, sorts the result, and joins their names.

<<< @/../examples/tasks.te{te}

Try changing the first task to `done: true`. The list of names changes and the original array still contains three elements.
