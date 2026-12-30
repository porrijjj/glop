# Setup

Glopper is an early beta for Windows only. A later beta may not open projects saved with an earlier one.

## Install

Download and run `install-glopper.exe` from the [Releases](https://github.com/porrijjj/glopper/releases) page. Windows warns because the installer is not signed; click **More info**, then **Run anyway**.

The installer lets you choose shortcuts (Start menu on by default, Desktop off), installs both the desktop app and the `glopper` command for your user without administrator rights, and opens the app. Restart any terminals that were already open so they recognize `glopper`.

You can also build the installer yourself. See [Building from source](building.md).

## First start

Set your name once on this computer by entering it in the app, or by running `glopper you "Your name"`.

This also adds a small skill to `.agents/skills` and `.claude/skills` in your home folder so AI agents know when to use Glopper.

## Settings

Click the gear icon at the top right to switch the theme or manage extensions and libraries. These settings apply across all projects on this computer. You can also set the theme from a terminal with `glopper settings --theme dark` (or `light` or `system`).

Next: [Quick start](quick-start.md)

## Update

The app checks for new versions in the background (beta versions also receive beta updates). To check right away, click the update icon next to the gear. When an update is available, that icon turns green. Click it, then click **Restart to update**.

If you build from source, see [how to update](building.md#update). Either way, your projects and settings are preserved.
