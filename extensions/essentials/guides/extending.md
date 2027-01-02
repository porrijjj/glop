# Writing an extension

An extension is a folder with an `extension.json` file. It can add asset types and custom work types with their stages, tags, validations, and tools, as well as icons, file types, link types, views, sections, tabs, properties, and guides. These guides build a made-up `flags` extension step by step.

## Which guide to read

- [Adding types of work](work-types.md) — asset types, stages, tags, custom work types, subtypes, project folders, and grouping work.
- [Making tools and validations](tools-validations.md) — validations, tools, and automatic validation tools (also for a project without an extension).
- [Writing guides](writing-guides.md) — writing and organizing guides and `onboarding.md` (also for a project without an extension).
- [Adding properties](properties.md) — saved properties, custom property kinds, and calculated properties (also for a project without an extension).
- [Showing files](file-types.md) — custom file types, previews, and reusing another file type's viewer.
- [Recognizing links](link-types.md) — custom link types that turn website links into lasting addresses.
- [Adding to the page](page.md) — icons, views, standalone views, widgets, sections, and tabs.
- [Building on other extensions](building-on.md) — listing other extensions in `needs` and extending their types.

## Minimal extension

Make a folder `flags` outside any project, and put this in `flags/extension.json`:

```json
{
  "format": 6, "id": "flags", "name": "Flags", "version": "0.1.0",
  "about": "Make, change or review flags. Use it for every banner in a game.",
  "needs": [{ "id": "glopper", "version": "0.0.0" }, { "id": "assets", "version": "0.0.0" }],
  "types": [{
    "id": "banner", "of": "assets/asset", "name": "Banner", "about": "Hangs from a pole.", "stages": ["sketch", "cloth"],
    "approval": { "by": ["person", "agent"], "open_results": "block" }
  }],
  "stages": [
    { "id": "sketch", "name": "Sketch", "goal": "Settle the colors.", "done": "Every color is chosen.", "holds": "one" },
    { "id": "cloth", "name": "Cloth", "goal": "Make the final picture.", "done": "It can go into the game.", "holds": "one" }
  ]
}
```

- `about` tells agents when to use this extension. It is all they read before deciding.
- `needs` names the oldest Glopper version that can use it, including betas such as `0.1.0-beta.7`. Run `glopper --version` to see yours. A beta comes before its release, so requiring `0.1.0` does not work with betas of `0.1.0`. It can also list [other extensions](building-on.md).
- `"of": "assets/asset"` makes it an asset type, a subtype of Asset from the built-in Assets extension, which is why `needs` lists it. Leave it out to add a custom work type (see [Adding types of work](work-types.md)).
- `approval` sets who can review steps for this type. An open result on a required validation always blocks Done; `open_results` (`block` or `allowed`) controls whether an open result on an optional validation does too.

## Try it

Commands that change a project need your user. Run `glopper onboard` to see how to set it. Then make a folder `harbor` beside `flags`, not inside it, and run these commands there:

```
glopper init
glopper install ../flags
glopper add asset "Harbor banner" --asset-type banner --folder assets/harbor-banner --requested-by "Ann"
glopper show "Harbor banner"
```

Glopper links directly to `flags`, so saved edits take effect immediately. Outside your extension, the asset type is called `flags/banner`, so another extension can have a `banner` too. Run `glopper extensions` to list anything you have to fix, and `glopper open` to see the project in your browser.

## Restrictions

- **A program not listed in `programs`,** such as plain `python`. Other computers might not have it, or might have another version.
- **A path that leads out of the folder,** starts with `/`, or contains `\`.
- **Another extension with the same `id`,** unless somebody adds `--replace`.

While you work on an extension in a folder, Glopper still shows its work, but an error in types or stages stops changes to it, and an error in validations or tools stops setting steps to Done. If Glopper cannot read `extension.json` at all, that work shows as Invalid until you fix it. Invalid ZIP or repo extensions cannot be installed.

## Sharing your extension

- **As a repo:** Put `flags` on GitHub. For each new version, raise `version` and push a tag such as `v0.1.0`. Others run `glopper install https://github.com/OWNER/flags` in their project and get the newest tag. The project remembers that address, so everyone else on the team only runs `glopper install`. When you push a newer tag, the app shows an available update, and **What's new** opens your repository's releases page. That page is empty until you publish a release on GitHub.
- **As a ZIP:** Run `git archive --output flags.zip v0.1.0` to make one. People can install it from disk, or from an address that ends with `.zip`. A project remembers only the web address. When you try the ZIP yourself, add `--replace` so it takes the place of your folder. Run `glopper install ../flags --replace` to switch back.
- **In a library:** A library is a public GitHub repository with a `library.json` file listing extensions that people can install from **Settings > Library**. Glopper includes one built-in library; to add another, choose **Add library** there, or run `glopper add-library https://github.com/OWNER/NAME`. Example `library.json`:

  ```json
  {
    "format": 1,
    "name": "Bakers",
    "extensions": [{
      "id": "flags", "name": "Flags", "by": "Bakers", "about": "Make and review flags.",
      "repo": "https://github.com/bakers/flags"
    }]
  }
  ```

  Libraries do not pin versions; Glopper always installs the latest version tag.
