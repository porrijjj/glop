# Setup

Glopper is a pre-release with no downloadable release yet, so you build the installer from source. The installer is for Windows only for now.

## Install

First install Git and [Node](https://nodejs.org) 24.15 or newer. Then open a terminal and run:

```sh
git clone https://github.com/porrijjj/glopper.git
cd glopper
npm ci
npm run installer
```

Run `dist/installer/install-glopper.exe`. It installs both the desktop app and the `glopper` command for your user without administrator rights, then opens the app. Restart any terminals that were already open so they recognize `glopper`.

## First start

Set your name once on this computer by entering it in the app, or by running `glopper you "Your name"`.

This also adds a small skill to `.agents/skills` and `.claude/skills` in your home folder so AI agents know when to use Glopper.

Next: [Quick start](quick-start.md)

## Update

Open a terminal in the `glopper` folder and run:

```sh
git pull
npm ci
npm run installer
```

Run `dist/installer/install-glopper.exe` again. Your projects and settings are preserved.
