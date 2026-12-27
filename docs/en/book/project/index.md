# Projects and targets

`project.json` defines the entry point, project type, and named targets. The CLI template populates those fields when you create a project.

~~~json
{
  "name": "hello",
  "version": "0.1.0",
  "type": "app",
  "entry": "src/main.te",
  "defaultTarget": "local",
  "targets": { "local": "host" }
}
~~~

## Templates and profiles

`teyra create` offers `cli` or `app` for console programs, `ui` for windowed apps, `server` for services, `low-level` for low-level programs, and `library` for libraries.

~~~bash
teyra check --target local
teyra build --dev
teyra build --prod
teyra run --dev
teyra run --prod
~~~

Use `--dev` for development and `--prod` for an optimized executable. In development, `run` can update a running desktop app when you save. A change that cannot be applied as a patch requires a new launch. Reload capabilities depend on the target platform.

## Choose a target

You can name an exact target, for example `"linux": "x86_64-unknown-linux-gnu"`. Source checking and building for the target are separate steps. Building needs the matching SDK, system libraries, and linker.

## For tool authors

See the [state transfer and hot reload examples](/en/sdk/runtime/development/). They show how a failed migration preserves earlier data and how to let an old callback finish.
