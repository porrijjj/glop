# Writing an extension

An extension is a folder with an `extension.json`. It can bring an area, which is one kind of asset work with its own asset types, stages, tags, validations and tools. It can also bring a guide, with or without an area. Here a made-up one for flags grows step by step.

## The smallest one

Make a folder `flags` outside of any project, and put this into `flags/extension.json`:

```json
{
  "id": "flags", "name": "Flags", "version": "0.1.0",
  "about": "Make, change or review flags. Use it for every banner in a game.",
  "needs": [{ "id": "glop", "version": "0.0.0" }],
  "area": {
    "icon": "flag",
    "types": [{ "id": "banner", "name": "Banner", "about": "Hangs from a pole.", "stages": ["sketch", "cloth"] }],
    "stages": [
      { "id": "sketch", "name": "Sketch", "goal": "Settle the colors.", "done": "Every color is chosen.", "holds": "one" },
      { "id": "cloth", "name": "Cloth", "goal": "Make the final picture.", "done": "It can go into the game.", "holds": "one" }
    ],
    "tags": [], "validations": [], "tools": [],
    "approval": { "by": ["person", "agent"], "open_results": "block" }
  }
}
```

`about` says when to use it, and agents read only that before they decide. `needs` names the oldest glop that can use it, and `glop --version` says which one you have. `approval` says who may approve a step. With `block`, nobody can while a result is open.

## Try it

Make a folder `harbor` beside `flags`, not inside it, and type this there:

```
glop init
glop install ../flags
glop add asset "Harbor banner" --asset-type banner --folder assets/harbor-banner
glop show "Harbor banner"
```

glop uses `flags` where it is, so each change you save there counts at once. `glop extensions` lists what you have to correct, and `glop open` shows the project in your browser.

## Asset types, stages, tags and validations

An asset goes through the stages of its asset type, in that order. A stage `holds` `one` main file or `several`. Tags say how assets of one type differ, and those that answer one question share a tag group. In `area`, put these in place of the empty `tags` and `validations`:

```json
"tag_groups": [{ "id": "size", "name": "Size", "about": "How large it is in the game." }],
"tags": [{ "id": "small", "name": "Small", "about": "On a boat.", "types": ["banner"], "group": "size" },
         { "id": "large", "name": "Large", "about": "On a tower.", "types": ["banner"], "group": "size" }],
"validations": [{
  "id": "far-away", "name": "Clear from far away",
  "proves": "Its colors can be told apart when it is 32 pixels wide.",
  "types": ["banner"], "stages": ["cloth"], "on": ["whole", "part"], "required": true, "evidence": true
}]
```

- A validation says what has to be true, so clearly that two people find the same. `evidence` asks for a file that shows it.
- With `"tags": ["small"]`, a validation or a tool is only for assets with that tag. With `files`, it names pictures or texts that explain it.
- With `"requires": ["size"]` in a stage, nobody can approve it before the asset has a tag of that group. With `"optional": ["sketch"]` in an asset type, its assets only have that stage when somebody plans it.
- Keep each `id` once an asset uses it. A `name` can change.

## A guide

A guide says how to do the work well: in which order, what often goes wrong, and what helps. Write `flags/guides/start.md`, and put `"guide": "guides/start.md"` beside `area`. `glop guide flags` prints it. After you type `glop install ../flags` again, agents find it by themselves. Keep it short, and put what only some need into other files beside it.

## Tools

`glop tool ID` runs a tool. It has to work on every computer, so the extension names all it needs. This one is written in Python, for which `uv` gets Python and its packages. Save it as `flags/tools/stripes.py`:

```python
import sys
from PIL import Image, ImageColor
*colors, file = sys.argv[1:]
flag = Image.new("RGB", (1, len(colors)))
flag.putdata([ImageColor.getrgb(color) for color in colors])
flag.resize((960, 640), Image.Resampling.NEAREST).save(file)
```

Get uv for yourself with `pip install uv`. Then type `uv init --bare --name flags-tools tools` and `uv add --project tools pillow` in `flags`. That writes `tools/uv.lock`, which has the exact version of each package.

In `area`, put this in place of the empty `tools`:

```json
"tools": [{
  "id": "stripes", "name": "Stripes", "use": "Draws a flag with a stripe for each color, from top to bottom.",
  "types": ["banner"], "stages": ["sketch", "cloth"], "args": "COLOR ... FILE.png",
  "run": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/stripes.py"]
}]
```

Beside `area`, put this:

```json
"prepare": [{ "run": ["uv", "sync", "--project", "./tools", "--locked"], "lock": "tools/uv.lock" }],
"programs": { "uv": { "version": "0.14.0",
  "windows-x64": { "get": "https://files.pythonhosted.org/packages/bf/58/06a44d31faa6c149eb8ff52b5f8788a1a7ab49a99600d648c49c96d0f53d/uv-0.14.0-py3-none-win_amd64.whl", "sha256": "bf2aa77b0798ddc74520593c4a89f37deca603761eec08a792587a934f42ecb3", "file": "uv-0.14.0.data/scripts/uv.exe" },
  "mac-x64": { "get": "https://files.pythonhosted.org/packages/cc/44/25800c67dc2bfc113b878c51d46efb9de2db785315106197530caa393fdf/uv-0.14.0-py3-none-macosx_10_12_x86_64.whl", "sha256": "278b26679b8213678e50c675d44fe374086ae4451c10503021fba1745af1317f", "file": "uv-0.14.0.data/scripts/uv" },
  "mac-arm64": { "get": "https://files.pythonhosted.org/packages/4f/b6/53273f03693939d28b735d44d37dadd578187efefab8f91e1b3fdfb5dbfe/uv-0.14.0-py3-none-macosx_11_0_arm64.whl", "sha256": "facb765f1064d5831935155ff350e181a691aeb57671edac3df03e4fc19c43ee", "file": "uv-0.14.0.data/scripts/uv" },
  "linux-x64": { "get": "https://files.pythonhosted.org/packages/82/2e/71128f4d8235d7d82560f0c9ab305f26880a2122e4402f464dff7aae14f1/uv-0.14.0-py3-none-manylinux2014_x86_64.manylinux_2_17_x86_64.whl", "sha256": "db600d1278ae358b79cad74f956e1e147a9d234303dbf67c2749bb9f0446bb66", "file": "uv-0.14.0.data/scripts/uv" }
} }
```

- Now `glop tool stripes navy white flag.png` in `harbor` draws a flag.
- A tool runs in the folder somebody is in. In `run`, a word that starts with `./` is a file of the extension, and any other stays as it is.
- `prepare` runs once, and again when its `lock` changes. `programs` are ZIPs that glop downloads. Those of uv are at https://pypi.org/project/uv/#files, each with its SHA256, also for `windows-arm64` and `linux-arm64`.

## What glop refuses

- **A program without a name in `programs`**, such as plain `python`. Others may not have it, or another version.
- **A path that leads out of the folder**, starts with `/` or has a `\`.
- **Another extension with the same `id`**, unless somebody adds `--replace`.

While you work on it in a folder, glop still shows its assets, but nobody can change one before you correct what is wrong. If it can't read the file at all, they are Invalid until then. A ZIP or a repo with something wrong isn't installed at all.

## Give it to others

- **As a repo:** put `flags` on GitHub. For each version, raise `version` and push a tag such as `v0.1.0`. Others type `glop install https://github.com/OWNER/flags` in their project and get the newest tag. The project remembers that address, so whoever joins it only types `glop install`.
- **As a ZIP:** `git archive --output flags.zip v0.1.0` makes one. It can be installed from a disk, or from an address that ends with `.zip`, and a project remembers only the address. When you try it yourself, it takes the place of your folder, so add `--replace`. With `glop install ../flags --replace` you go back.
