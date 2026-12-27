# glopper

glopper tracks the assets of a game as you make them: what is planned, who works on each one, what was handed in, what validations found, and what a reviewer said. People use a dashboard in their browser, and agents use the `glopper` command. Both always show the same project.

- **Everything stays in your project,** as small text files in Git with your game. There is no account.
- **Assets move through stages,** such as Sketch or Build. A stage is done only when the exact files handed in are approved. Any file that changes later is reviewed again.
- **Extensions add the kinds of asset work you need,** such as props or sounds. Each brings its own stages, validations, tools, and guides.

This is a draft. There is no release yet, so you build it yourself.

## Set it up

You need Git and [Node](https://nodejs.org) 24.15 or newer.

```sh
git clone https://github.com/porrijjj/glop.git
cd glopper
npm ci
npm run build
npm install -g .           # from now on, glopper works in every folder
glopper you "Your name"       # who you are, once on each computer
```

The last line also adds a small skill to `.agents/skills` and `.claude/skills` in your home folder, so your agents know when to use glopper.

## Quick start

In your game's folder:

```sh
glopper init                                         # make a project out of this folder
glopper install FOLDER                               # add an extension, from a folder, a ZIP or a repo
glopper add task "Build the pier" --requested-by "Your name"
glopper open                                         # see the dashboard in your browser
```

Then tell your agent what you want. To try `glopper install FOLDER`, use either extension in `example/extensions`. Your agent learns how to use glopper on its own. `glopper help` lists every command, and `glopper help COMMAND` explains one.

## Where things go in your project

| Folder | What it holds |
|---|---|
| `glopper/` | Tasks, assets, team, and settings as text files. Keep it in Git. Edit only the settings: `project.json`, `statuses.json`, `properties.json`, `pages.json`, and `tags/`. |
| Any other folder | Your asset files, wherever you like, such as `assets/props/lantern/`. |
| `.glopper/` | Files glopper makes again on its own. Git ignores it. |

See [example/game](example/game) for a full project.

## Extend it

An extension is a folder with an `extension.json` file. It can add asset types, stages, validations, tools, and a guide for agents. `glopper guide extending` walks through writing one step by step, and [example/extensions](example/extensions) has two small ones.

## Read more

- [Working with glopper](guides/start.md), where agents start too
- [Making an asset](guides/making.md)
- [Reviewing an asset](guides/reviewing.md)
- [Writing an extension](guides/extending.md)

## What is in this repo

| Folder | What it holds |
|---|---|
| `src/` | The code of glopper. |
| `extensions/` | File types that come with glopper. |
| `guides/` | Texts shown by `glopper guide`. |
| `example/` | A made-up game with two extensions. |
| `scripts/` | Build and verification scripts. `npm run check` runs them all. |

## License

[MIT](LICENSE)
