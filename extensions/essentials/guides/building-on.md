# Building on other extensions

This guide covers building an extension on top of others—adding properties, validations, tools, and choices to their types, or using their icons and file types. Read `glopper guide essentials/extending` first.

List each extension you build on in `needs`, next to Glopper. Here a `stories` extension builds on `bugs`: it lets a bug name the story it happens in, and adds a choice to the bug's **Area**. In `stories/extension.json`:

```json
{
  "needs": [
    { "id": "glopper", "version": "0.1.0-beta.10" },
    { "id": "bugs", "version": "0.3.0" }
  ],
  "properties": [{
    "id": "story", "name": "Story", "kind": "record", "of": ["stories/story"],
    "types": { "bugs/bug": "saved" }
  }],
  "choices": [{ "property": "bugs/area", "choices": [{ "id": "scene", "name": "Story scene" }] }]
}
```

`bugs` allows more choices with `"choices": "added"` in its property, and lists its own the same way:

```json
{
  "properties": [{
    "id": "area", "name": "Area", "kind": "choice",
    "types": { "bugs/bug": "saved" }, "choices": "added"
  }],
  "choices": [{ "property": "bugs/area", "choices": [{ "id": "menu", "name": "Menu" }] }]
}
```

- `version` is the oldest version that works; any newer version works too.
- You can only use extensions listed in `needs`, always with full IDs such as `bugs/area`. To use anything from an extension that `bugs` needs, list it in your own `needs` too.
- A choice belongs to the extension that adds it, as in `glopper set BUG --bugs/area stories/scene`.
- A project can also add choices to an `"added"` property via `choices` in `glopper/properties.json`.
- A validation or tool for another extension's type names that type and its stages, such as `"types": ["stories/story"], "stages": ["stories/storyboard"]`. It works like the ones the other extension brings and can only add to them, never change them.
- If your extension is removed from a project, its validations and tools go away; Done steps stay Done, and results stay saved. If the project still lists your extension but it cannot be used on a computer, nobody can set affected steps to Done there until that is fixed, because Glopper cannot tell which validations are missing.
- `glopper install` also installs the extensions yours needs and adds them to the project. It looks in the project first, then in your libraries, so list yours and the extensions it needs in the same library. An extension that is too old is updated from its own repo. Anything Glopper cannot find must be installed first, including one you are still developing in a folder.
- If an extension you need is missing, too old, or has an error, nobody can use your extension until that is fixed. Its records stay as they are.
- An extension cannot be uninstalled or removed from a project while another extension needs it.
- Two extensions cannot need each other; move what both use into a third extension.
- Set Glopper's version in `needs` to at least `0.1.0-beta.10` so older versions tell people to update.

See `example/extensions/stories` and `example/extensions/bugs`.
