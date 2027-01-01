# Quick start

Make sure you have [installed Glopper](setup.md) first. Open a terminal in your project folder and run these commands (replace `"Your name"` with the name you set up):

```sh
glopper init                                         # start a Glopper project in this folder
glopper add task "Build the pier" --requested-by "Your name" --by "Your name"
glopper open                                         # open the dashboard in your browser
```

You can also open the folder directly in the Glopper desktop app instead of running `glopper open`.

`glopper init` also adds a line to `AGENTS.md` that tells AI agents to run `glopper onboard`, or `glopper guide` if they already have a name on the team.

## Add an extension

A new project starts with tasks and epics. For assets, add an extension that defines asset types and their stages. In the app, open **Settings > Extensions** and click **Install** on an extension to install it and add it to the open project.

In a terminal, pass a local folder path, a ZIP file, or a repository URL in place of `FOLDER`:

```sh
glopper install FOLDER                               # a folder, a ZIP file or the address of a repo
```

To try one right away, use any of the three examples in [example/extensions](../example/extensions): `flags`, `noises`, or `props`. To create your own, see [Writing an extension](../extensions/essentials/guides/extending.md).

## Command help

Run `glopper help` to list every command, or `glopper help COMMAND` for help on a specific command.

See [example/game](../example/game) for a complete example project.
