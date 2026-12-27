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
  <a href="docs/guides/extending.md">Extensions</a> ·
  <a href="example/game">Example project</a> ·
  <a href="LICENSE">MIT license</a>
</p>

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/hero-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/hero-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.webp">
  <img src="docs/images/hero-light.webp" width="100%" alt="The Glopper app: a list of assets with their statuses, a 3D mushroom, and two comments pinned to spots on it">
</picture>

## Standardized asset pipeline &nbsp;<img src="docs/images/slime-puzzled.svg" height="44" alt="">

Every AI result comes out in a different quality. In Glopper, all assets of one type go through the same stages and the same validations. You define both in an [extension](docs/guides/extending.md).

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/pipeline-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/pipeline-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/pipeline-dark.webp">
  <img src="docs/images/pipeline-light.webp" width="100%" alt="A mushroom and a boat, each in the stages Sketch, Build, Carve and Paint">
</picture>

## Visual review &nbsp;<img src="docs/images/slime-points.svg" height="44" alt="">

It is hard to describe in a chat which part looks wrong. In Glopper, you mark the spot on a 3D model, picture, video or sound and write a comment there. Your agent can read the comment and hand in a new version.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/review-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/review-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/review-dark.webp">
  <img src="docs/images/review-light.webp" width="100%" alt="A chat: “Make the wingtips follow a little later.” The agent answers “A new version is ready to look at.” An arrow leads to a gull in Glopper with the status In review and the comment about its wingtip">
</picture>

## Validations and approval &nbsp;<img src="docs/images/slime-check.svg" height="44" alt="">

The AI says it is finished, and it isn't. In Glopper, an asset counts as done only after its exact files have been reviewed and approved.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/validations-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/validations-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/validations-dark.webp">
  <img src="docs/images/validations-light.webp" width="100%" alt="The validations of the mushroom: one is open, two have not run, one has passed">
</picture>

## Approval history &nbsp;<img src="docs/images/slime-stack.svg" height="44" alt="">

Nobody remembers which version was approved. Glopper keeps every review and approval with its date. If an approved file changes, the asset goes back to In review. To get earlier versions of a file back, keep the project in Git.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/history-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/history-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/history-dark.webp">
  <img src="docs/images/history-light.webp" width="100%" alt="Four approvals of a boat from February 27 to March 7, each with a picture of the stage and the words of the reviewer">
</picture>

## Task board &nbsp;<img src="docs/images/slime-card.svg" height="44" alt="">

The work is spread over many chats, and the next chat knows nothing about it. In Glopper, tasks, files and comments are in one project that you and your agents can read.

<picture>
  <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="docs/images/board-phone-dark.webp">
  <source media="(max-width: 600px)" srcset="docs/images/board-phone-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/board-dark.webp">
  <img src="docs/images/board-light.webp" width="100%" alt="A board with tasks in the columns To do, In progress, In review and Done">
</picture>

## Installation

Glopper is a pre-release for Windows without a download yet. [Setup](docs/setup.md) lists the two programs you need before you run these commands:

```sh
git clone https://github.com/porrijjj/glopper.git
cd glopper
npm ci
npm run installer
```

Then run `dist/installer/install-glopper.exe` and open your project's folder in the app.

More: [Quick start](docs/quick-start.md) · [All docs](docs/README.md)
