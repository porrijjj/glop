# Building from source

Install Git and [Node](https://nodejs.org) 24.15 or newer first.

## Build the installer

This requires Windows. Run:

```sh
git clone https://github.com/porrijjj/glopper.git
cd glopper
npm ci
npm run installer
```

Then run `dist/installer/install-glopper.exe`.

## Update

In the `glopper` folder, run:

```sh
git pull
npm ci
npm run installer
```

Then run `dist/installer/install-glopper.exe` again.

## Commands

Run `npm ci` once before using these:

| Command | What it does |
|---|---|
| `npm run check` | Runs linting, formatting, type safety, and the test suite. |
| `npm run build` | Builds the dashboard, the `glopper` command, and the built-in extensions. |
| `npm run glopper -- COMMAND` | Runs a `glopper` command from this checkout using an isolated home folder (`.home/`). |
| `npm run installer` | Builds the Windows installer. Requires Windows and a commit on `main`. |

## Repository structure

| Folder | What it holds |
|---|---|
| `src/` | Source code for the CLI, server, dashboard, and desktop app. |
| `extensions/` | Built-in extensions (file types and Look dev). |
| `docs/` | Documentation pages, including `docs/guides/` shown by `glopper guide`. |
| `example/` | Sample project with five extensions: `bugs`, `flags`, `noises`, `props`, and `stories`. |
| `scripts/` | Build and verification scripts. |
