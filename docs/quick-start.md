# Quick start

You need an [installed Glopper](setup.md). In your project's folder:

```sh
glopper init                                         # start a Glopper project in this folder
glopper add task "Build the pier" --requested-by "Your name"
glopper open                                         # open the dashboard in your browser
```

You can also open the folder in the app.

`glopper init` also adds a line to `AGENTS.md` that points agents to `glopper guide`.

## Add an extension

Assets need an extension, which brings their asset types and stages.

```sh
glopper install FOLDER                               # a folder, a ZIP file or the address of a repo
```

To try it, use one of the three in [example/extensions](../example/extensions): `flags`, `noises` or `props`. To write your own, see [Writing an extension](guides/extending.md).

## Command help

`glopper help` lists every command, and `glopper help COMMAND` explains one.

For a full project, look at [example/game](../example/game).
