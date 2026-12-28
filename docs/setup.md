# Setup

Glopper is an early beta for Windows only. A later beta may not open projects saved with an earlier one.

## Install

Download and run `install-glopper.exe` from the [Releases](https://github.com/porrijjj/glopper/releases) page. Windows warns because the installer is not signed; click **More info**, then **Run anyway**.

The installer lets you choose shortcuts (Start menu on by default, Desktop off), installs both the desktop app and the `glopper` command for your user without administrator rights, and opens the app. Restart any terminals that were already open so they recognize `glopper`.

### Build from source

If you prefer to build the installer yourself, install Git and [Node](https://nodejs.org) 24.15 or newer, then run:

```sh
git clone https://github.com/porrijjj/glopper.git
cd glopper
npm ci
npm run installer
```

Then run `dist/installer/install-glopper.exe`.

## First start

Set your name once on this computer by entering it in the app, or by running `glopper you "Your name"`.

This also adds a small skill to `.agents/skills` and `.claude/skills` in your home folder so AI agents know when to use Glopper.

## Settings

Click the gear icon at the top right to switch the theme or manage extensions and libraries. These settings apply across all projects on this computer. You can also set the theme from a terminal with `glopper settings --theme dark` (or `light` or `system`).

Next: [Quick start](quick-start.md)

## Update

The app checks for new versions in the background (beta versions also receive beta updates). To check right away, click the refresh icon next to the gear. When an update is available, that icon changes to a blue update icon. Click it, then click **Restart to update**.

To update from source instead, open a terminal in the `glopper` folder and run:

```sh
git pull
npm ci
npm run installer
```

Run `dist/installer/install-glopper.exe` again. Your projects and settings are preserved.
