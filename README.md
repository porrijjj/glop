# Glopper

Glopper tracks the assets and tasks of a game as you make them: what is planned, who is working on each asset, what was handed in, what validations found, and what a reviewer said. People use the dashboard in the Glopper app or in a browser, and AI agents use the `glopper` CLI. Both always show the same project.

- **Everything stays in your project** as small text files in Git alongside your game. There is no account or password.
- **Assets move through stages,** such as Sketch or Build. A stage is done only when the exact files handed in are approved. If a file changes later, it is reviewed again.
- **Extensions add the types of asset work you need,** such as props or sounds. Each brings its own stages, validations, tools, and guides.

This is a pre-release draft. There is no release yet, so you build the installer from source.

## Setup

The installer is currently for Windows only. Building it requires Git and [Node](https://nodejs.org) 24.15 or newer.

```sh
git clone https://github.com/porrijjj/glopper.git
cd glopper
npm ci
npm run installer
```

Run `dist/installer/install-glopper.exe`. It installs Glopper for your user without administrator rights, sets up both the desktop app and the `glopper` CLI, and opens the app. Restart any already-open terminals so they pick up the `glopper` command.

Set up your user once on this computer by entering your name in the app window, or by running `glopper you "Your name"`. This also adds a small skill to `.agents/skills` and `.claude/skills` in your home folder so agents know when to use Glopper.

To update, run `git pull`, `npm ci`, and `npm run installer`, then run `dist/installer/install-glopper.exe` again. Your projects and settings are preserved.

## Quick start

In your game's folder:

```sh
glopper init                                         # initialize a Glopper project in this folder
glopper install FOLDER                               # add an extension from a folder, ZIP file, or repo URL
glopper add task "Build the pier" --requested-by "Your name"
glopper open                                         # open the dashboard in your browser
```

To try `glopper install FOLDER`, use any of the three extensions in `example/extensions` (`flags`, `noises`, or `props`). You can also open the folder in the desktop app instead of running `glopper open`.

Then tell your agent what you want; it will learn how to use Glopper on its own. Run `glopper help` to list every command, or `glopper help COMMAND` for help on one.

## Where things go in your project

| Folder | What it holds |
|---|---|
| `glopper/` | Tasks, assets, team, and settings as text files. Commit this folder to Git. Edit only the settings files: `project.json`, `statuses.json`, `properties.json`, `pages.json`, and `tags/`. |
| Any other folder | Your asset files, wherever you prefer (for example, `assets/props/lantern/`). |
| `.glopper/` | Cache files Glopper regenerates automatically. Ignored by Git. |

You can customize the dashboard's pages and tabs in `glopper/pages.json`, and set `default_page` to choose which page or tab opens first. See [example/game](example/game) for a full project.

## Extend Glopper

An extension is a folder with an `extension.json` file. It can add asset types, stages, validations, tools, file types, views, sections, properties, and a guide for agents. Run `glopper guide extending` for a step-by-step walkthrough, or look at the three examples in [example/extensions](example/extensions) (`flags`, `noises`, and `props`).

## Read more

- [Working with Glopper](guides/start.md) (where agents start too)
- [Making an asset](guides/making.md)
- [Reviewing an asset](guides/reviewing.md)
- [Writing an extension](guides/extending.md)
- [Glossary](src/glossary.json)

## What is in this repo

| Folder | What it holds |
|---|---|
| `src/` | Source code for Glopper (CLI, server, dashboard, and desktop app). |
| `extensions/` | Built-in extensions (file types and Look dev). |
| `guides/` | Built-in guides shown by `glopper guide`. |
| `example/` | A sample game project with three extensions (`flags`, `noises`, and `props`). |
| `scripts/` | Build and verification scripts (`npm run check` runs all verifications). |

## License

[MIT](LICENSE)
