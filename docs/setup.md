# Setup

There is no release yet, so you build the installer from source. It is for Windows only so far.

## Install

You need Git and [Node](https://nodejs.org) 24.15 or newer.

```sh
git clone https://github.com/porrijjj/glopper.git
cd glopper
npm ci
npm run installer
```

Run `dist/installer/install-glopper.exe`. It installs the app and the `glopper` command for your user, without administrator rights, and opens the app. Restart terminals that were already open so they find `glopper`.

## First start

Enter your name in the app, or run `glopper you "Your name"`. You do this once on each computer.

This also adds a small skill to `.agents/skills` and `.claude/skills` in your home folder, so agents know when to use Glopper.

Next: [Quick start](quick-start.md)

## Update

In the `glopper` folder:

```sh
git pull
npm ci
npm run installer
```

Run `dist/installer/install-glopper.exe` again. Your projects and settings stay.
