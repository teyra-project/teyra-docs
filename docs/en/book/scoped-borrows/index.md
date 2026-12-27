# Borrows in calls and tasks

## A scoped exclusive borrow of a global

A mutable global can be borrowed temporarily through `&mut` in a synchronous function. Use that reference to access its storage while the borrow is live. Ordinary access resumes when the borrow's scope ends.

<<< @/../examples/scoped-global.te{te}

The scope must end before that reference escapes. For data that needs one model instance per test or session, use [reactive scopes](/en/sdk/state/scopes/).

## References across a scoped await

An async function keeps live locals in its task frame. The compiler can hold the owner across suspension when a borrow stays in a checked scope. Here, a direct `await` ties an async lambda with one exclusive capture to a local owner.

<<< @/../examples/scoped-async-borrow.te{te}

For a stored future or a task with independent lifetime, keep owned values and explicit handles. Borrow admission depends on the call form, access mode, and checked lifetime.

## Calls and writeback

When a function writes a reference into a record through `&mut`, the compiler propagates the dependency to the caller's source owner. A synchronous scoped callback admits borrows whose access and completion can be checked. Returning a reference past the callback requires a checked origin contract.

[Tasks and cancellation](/en/book/tasks/)
