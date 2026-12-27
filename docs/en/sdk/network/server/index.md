# HTTP server

`std/app` · Native server.

`App.make` creates an app. The `get`, `post`, `put`, `patch`, and `delete` methods register routes. The handler receives a request context. `listen` owns the server loop and returns when it stops.

<<< @/../examples/http.te{te}

## Check the route

Put the program in `src/main.te`, run `teyra run`, and open a second terminal.

~~~bash
curl http://127.0.0.1:46827/health
~~~

Expect `ok`. For routes such as `/items/{id}`, use `ctx.param("id")` or typed parsing through `paramInt` or `paramUuid`. Implement authorization and error policy in the handler or shared server layer.
