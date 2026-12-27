# Building from source

You need Git and [Node](https://nodejs.org) 24.15 or newer. Run `npm ci` once, then:

| Command | What it does |
|---|---|
| `npm run check` | Runs all checks and tests. |
| `npm run build` | Builds the dashboard, the command and the extensions that come with Glopper. |
| `npm run glopper -- COMMAND` | Runs a command from this folder, with a home folder of its own, `.home/`. |
| `npm run installer` | Makes the installer. Windows only. It needs a commit that is on `main`. |

## Repository structure

| Folder | What it holds |
|---|---|
| `src/` | The source code: command, server, dashboard and app. |
| `extensions/` | The extensions that come with Glopper: file types and Look dev. |
| `docs/` | These pages, and in `docs/guides/` the guides that `glopper guide` shows. |
| `example/` | A sample project with three extensions: `flags`, `noises` and `props`. |
| `scripts/` | What builds and checks Glopper. |
