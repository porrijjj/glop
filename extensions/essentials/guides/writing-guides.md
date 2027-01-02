# Writing guides

This guide explains how to write, organize, and register guides for AI agents—either in an extension (`extension.json`) or directly in a project (`glopper/guides.json`). For an extension, read `glopper guide essentials/extending` first.

## Where guides go

- **In an extension:** write Markdown files in `guides/` (such as `flags/guides/making.md`) and list them under `guides` in `extension.json`. Read them with `glopper guide flags/making`, and run `glopper install ../flags` again after adding a guide so agents discover it.
- **In a project (without an extension):** write Markdown files in `glopper/guides/` (such as `glopper/guides/bread.md`) and list them in `glopper/guides.json` with `"format": 1` at the top (`{ "format": 1, "guides": [...] }`). Read them with `glopper guide bread` and assign them with `glopper set NAME --guides bread` (no extension prefix).

## Writing and registering a guide

A guide covers one job or technique: what to focus on and what often goes wrong. Add it to `guides`:

```json
"guides": [{
  "id": "making", "name": "Make flags", "about": "When you draw or change a flag.",
  "file": "guides/making.md"
}]
```

- Write several small guides rather than one large one—for example, separate guides for sketching flags, sewing cloth, and harbor colors. Do not list tools, since each tool already says what it does and when to use it.
- Give each agent user the guides its role needs, often several small ones.
- Split a guide if someone would need only part of it, or if two guides say the same thing. Move shared advice into a guide of its own and link to it from the others, since nobody can open or link to a single section of a guide.
- `about` says when to read it, so an agent can choose between several.
- If another guide should be read first, say so at the top of yours—for example, "Read `glopper guide essentials/making` first." Then yours only needs to cover what is specific to flags.
- To reference another guide in the same extension or project, link to its file, such as `[Hang a banner](hanging.md)`. Alone on its own line, the link appears as a card on the dashboard, and `glopper guide` shows the guide's command and when to read it right there. It lists the guides linked inside sentences at the end.
- With `"for_everyone": true`, every agent gets the whole guide from `glopper guide` without being given it. Use it only for what every agent in the project has to know, such as house rules. In an extension, set `needs` to at least `0.3.0` so older Glopper versions tell people to update instead of refusing the field.
- To give a guide to an agent on the team, run `glopper set NAME --guides "Make flags"`. That agent then gets it from `glopper guide`, after its own instructions.
- Skip a top heading in a guide, since its name already appears above it.
- To show all guides of a project in a tab, use `"data": "guides"` in `glopper/pages.json`.

## Extension onboarding

To tell a project which users your extension needs and which guides each gets, add a short `onboarding.md` beside `extension.json`. `glopper onboard` prints it in every project that uses the extension. Suggest users only where they are really needed.
