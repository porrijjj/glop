<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.svg">
    <img src="docs/images/banner-light.svg" width="420" alt="Glopper">
  </picture>
</h1>

<p align="center"><b>Project management and asset review for people and AI agents</b></p>

<p align="center">
  <a href="#installation"><b>Installation</b></a> ·
  <a href="docs/README.md">Docs</a> ·
  <a href="extensions/essentials/guides/extending.md">Extensions</a> ·
  <a href="example/game">Example project</a> ·
  <a href="LICENSE">MIT license</a>
</p>

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/hero-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/hero-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.webp">
  <img src="docs/images/hero-light.webp" width="100%" alt="The Glopper dashboard showing a list of assets with their statuses, a 3D mushroom model, and two comments pinned to spots on it">
</picture>

## Standardized asset workflow &nbsp;<img src="docs/images/slime-puzzled.svg" height="44" alt="">

Ask an AI for the same thing twice and you get two different results. Glopper takes every asset of a type through the stages and validations set for that type. You define both in an [extension](extensions/essentials/guides/extending.md).

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/workflow-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/workflow-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/workflow-dark.webp">
  <img src="docs/images/workflow-light.webp" width="100%" alt="A mushroom and a boat progressing through the Sketch, Build, Carve, and Paint stages">
</picture>

## Visual review &nbsp;<img src="docs/images/slime-points.svg" height="44" alt="">

Describing a small visual fix in chat takes forever. Mark the spot on a 3D model, image, video, or sound to pin a comment right there. Your agent can read it and make a new version.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/review-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/review-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/review-dark.webp">
  <img src="docs/images/review-light.webp" width="100%" alt="A chat where you ask “Make the wingtips lag a little further behind.” and your agent replies “There’s a new version to look at.”, pointing to a gull in Glopper with status In review and a pinned comment about its wingtip">
</picture>

## Validations and reviews &nbsp;<img src="docs/images/slime-check.svg" height="44" alt="">

Sometimes the AI says a file is done when it still has mistakes. An asset only counts as Done once its exact files pass required validations and a reviewer marks them Done.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/validations-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/validations-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/validations-dark.webp">
  <img src="docs/images/validations-light.webp" width="100%" alt="The Validations subtab for the mushroom asset: one validation is open, two have not run, and one has passed">
</picture>

## Past reviews &nbsp;<img src="docs/images/slime-stack.svg" height="44" alt="">

It is easy to forget which version passed its review. Glopper records every review with its date, and marks the stage as Changed if any of its files change afterward. Keep the project in Git if you want older copies of your files back.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/history-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/history-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/history-dark.webp">
  <img src="docs/images/history-light.webp" width="100%" alt="Four stage reviews for a boat between February 27 and March 7, each with a preview image and the reviewer’s note">
</picture>

## Task board &nbsp;<img src="docs/images/slime-card.svg" height="44" alt="">

Work gets lost across chats, and every new chat starts from zero. Glopper keeps tasks grouped into epics alongside files and comments, in one place you and your agents can look up. Each AI agent on the team can also have a role with its own instructions.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/board-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/board-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/board-dark.webp">
  <img src="docs/images/board-light.webp" width="100%" alt="A task board with cards in the To do, In progress, In review, Done, and Canceled columns">
</picture>

## Local files &nbsp;<img src="docs/images/slime-folder.svg" height="44" alt="">

Everything runs on your own computer, with no account and nothing to host. Your work lives as plain files in your project folder, so Git can keep the whole history.

## Installation

Glopper is an early beta for Windows only. Download and run `install-glopper.exe` from the [Releases](https://github.com/porrijjj/glopper/releases) page, then open your project folder in the app. Windows warns because the installer is not signed; click **More info**, then **Run anyway**.

See [Setup](docs/setup.md) for first-time setup, updates, and building from source.

More: [Quick start](docs/quick-start.md) · [All docs](docs/README.md)
