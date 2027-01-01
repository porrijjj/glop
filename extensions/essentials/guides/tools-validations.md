# Making tools and validations

This guide covers defining validations, tools, and tools that decide automatic validations. It applies both to extensions (`extension.json`) and to a project's own validations and tools (`glopper/validations.json` and `glopper/tools.json`). For an extension, read `glopper guide essentials/extending` first.

## In a project (without an extension)

A project can add validations in `glopper/validations.json` (with explanation `files` in `glopper/validations/`) and tools in `glopper/tools.json` (with tool files in `glopper/tools/`). Everything below works the same way, with these differences:

- Put `"format": 2` at the top of each file, e.g. `{ "format": 2, "validations": [...] }` or `{ "format": 2, "tools": [...], "prepare": [...], "programs": { ... } }`.
- Always include the extension prefix on `types` and `stages`, such as `"types": ["flags/banner"], "stages": ["flags/cloth"]`.
- A path starting with `./` in `run`, `validate`, or `prepare` refers to a file in `glopper/`. Project tools never run files through symbolic links.
- Project validations can only add to an extension's validations (never change or turn them off), can only name tools defined in `glopper/tools.json`, and setting `"looks_at": "step"` on a project validation never narrows which earlier stages make a Done step show as Changed.
- While any project validation has an error (including an error in a tool it uses) or `validations.json` cannot be read, no step in the project can be set to Done. Run `glopper project` to see what to fix. A missing tool file warns without stopping Done.
- Run a project tool with `glopper tool ID` (or `project.tools/ID` if an extension has a tool with the same ID). Only `glopper tool` and `glopper validate` run project tools; inspect `tools.json` before running tools in a project from someone else.

## Validations

Add a `validations` list to `extension.json` (or `glopper/validations.json`):

```json
"validations": [{
  "id": "far-away", "name": "Clear from far away",
  "proves": "Its colors can be told apart when it is 32 pixels wide.",
  "stages": ["cloth"], "on": ["whole", "part"], "method": "manual", "looks_at": "step", "required": true, "evidence": true
}]
```

- A validation says what has to be true, clearly enough that two people reach the same result. Set `evidence` to ask for a file that shows it.
- `method` sets how the validation is decided: `automatic` means the single tool in `tools` decides; `assisted` means the tools in `tools` measure and someone decides; `manual` means someone decides, and `tools` can optionally list tools that help.
- Split a validation that is partly automatic into two, so a pass from a tool never covers something nobody inspected.
- `looks_at` sets which files a result covers: `"step"` covers only the step's own files, while `"below"` (the default) also covers every earlier step it is built on. A result counts as long as those files stay the same, so use `"step"` when earlier steps do not matter. If every validation on a stage uses `"step"`, a Done step there shows as Changed only when its own files or those of the steps directly before it change (or earlier steps if a step directly before it has no files or needs no review).
- By default, a validation or tool applies to every type with one of its `stages`. Add `"types": ["banner"]` to limit it to the ones you name. Both `stages` and `types` can also name ones from [an extension yours needs](building-on.md). A stage that needs no review (`"approval": null`) cannot have validations.
- With `"filter": { "flags/size": "small" }` or `"filter": { "assets/tags": "flags/torn" }`, a validation or tool applies only to matching records. Multiple choices for one property match any of them, multiple properties match all of them, and `not` excludes matching records. Use `files` to list images or documents that explain a validation.
- When an update adds a required validation, existing Done steps stay Done until the work changes. To validate a Done step anyway, record a result for the new validation—it never changes the status, so if it fails, set the step to In progress with a note. When an update changes `looks_at`, existing results and Done steps keep covering what they covered before; the new setting applies starting with the next result or Done.

## Tools

`glopper tool ID` runs a tool. A tool has to work on every computer, so the extension (or project) names everything it needs. This one is written in Python, and `uv` gets Python and its packages. Save it as `flags/tools/stripes.py`:

```python
import sys
from PIL import Image, ImageColor
*colors, file = sys.argv[1:]
flag = Image.new("RGB", (1, len(colors)))
flag.putdata([ImageColor.getrgb(color) for color in colors])
flag.resize((960, 640), Image.Resampling.NEAREST).save(file)
```

Install `uv` on your computer with `pip install uv`. Then run `uv init --bare --name flags-tools tools` and `uv add --project tools pillow` in `flags`. That writes `tools/uv.lock` with the exact version of each package.

Add this to `extension.json`:

```json
"tools": [{
  "id": "stripes", "name": "Stripes", "use": "Draws a flag with a stripe for each color, from top to bottom.",
  "stages": ["sketch", "cloth"], "args": "COLOR ... FILE.png",
  "run": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/stripes.py"]
}],
"prepare": [{ "run": ["uv", "sync", "--project", "./tools", "--locked"], "lock": "tools/uv.lock" }],
"programs": { "uv": { "version": "0.14.0",
  "windows-x64": { "get": "https://files.pythonhosted.org/packages/bf/58/06a44d31faa6c149eb8ff52b5f8788a1a7ab49a99600d648c49c96d0f53d/uv-0.14.0-py3-none-win_amd64.whl", "sha256": "bf2aa77b0798ddc74520593c4a89f37deca603761eec08a792587a934f42ecb3", "file": "uv-0.14.0.data/scripts/uv.exe" },
  "mac-x64": { "get": "https://files.pythonhosted.org/packages/cc/44/25800c67dc2bfc113b878c51d46efb9de2db785315106197530caa393fdf/uv-0.14.0-py3-none-macosx_10_12_x86_64.whl", "sha256": "278b26679b8213678e50c675d44fe374086ae4451c10503021fba1745af1317f", "file": "uv-0.14.0.data/scripts/uv" },
  "mac-arm64": { "get": "https://files.pythonhosted.org/packages/4f/b6/53273f03693939d28b735d44d37dadd578187efefab8f91e1b3fdfb5dbfe/uv-0.14.0-py3-none-macosx_11_0_arm64.whl", "sha256": "facb765f1064d5831935155ff350e181a691aeb57671edac3df03e4fc19c43ee", "file": "uv-0.14.0.data/scripts/uv" },
  "linux-x64": { "get": "https://files.pythonhosted.org/packages/82/2e/71128f4d8235d7d82560f0c9ab305f26880a2122e4402f464dff7aae14f1/uv-0.14.0-py3-none-manylinux2014_x86_64.manylinux_2_17_x86_64.whl", "sha256": "db600d1278ae358b79cad74f956e1e147a9d234303dbf67c2749bb9f0446bb66", "file": "uv-0.14.0.data/scripts/uv" }
} }
```

- Run `glopper tool stripes navy white flag.png` in `harbor` to draw a flag.
- A tool runs in the folder you are in. In `run`, a word starting with `./` is a file of the extension, and any other word stays as written.
- `prepare` runs once, and again whenever its `lock` changes.
- `programs` are ZIP files that Glopper downloads. Find the `uv` files and their SHA256 values at https://pypi.org/project/uv/#files, including `windows-arm64` and `linux-arm64`.

## Tools that decide a validation

With `validate`, the tool of an `automatic` validation decides it by itself: `glopper validate NAME` runs it and saves its answer, and nobody can record that validation by hand. A reviewer can override a fail or a missing result by giving a reason. Without `validate`, someone runs the tool and records what it found.

This one verifies that every picture is wide enough. Save it as `flags/tools/wide.py`:

```python
import json, sys
from PIL import Image
question = json.load(open(sys.argv[1], encoding="utf-8"))
results = []
for file in question["files"]:
    width, height = Image.open(file["path"]).size
    outcome = "pass" if width >= 960 else "fail"
    results.append({"file": file["name"], "outcome": outcome, "finding": f"{width} x {height} pixels."})
json.dump({"results": results}, open("answer.json", "w", encoding="utf-8"))
```

Add the tool and the validation it decides to the lists in `extension.json`:

```json
"tools": [{
  "id": "width", "name": "Width", "use": "Measures how wide a picture is.",
  "stages": ["cloth"], "args": "QUESTION.json",
  "run": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/wide.py"],
  "validate": ["uv", "run", "--project", "./tools", "--frozen", "--no-sync", "./tools/wide.py"]
}],
"validations": [{
  "id": "wide", "name": "Wide enough", "proves": "Each picture is at least 960 pixels wide.",
  "stages": ["cloth"], "on": ["whole", "part"], "method": "automatic", "tools": ["width"], "looks_at": "step",
  "required": true, "evidence": false
}]
```

- `validate` uses the same format as `run`. Glopper appends the path to a JSON file containing `validation`, `stage`, `part`, `files`, and `supporting`. Each file has a `name` and either its full `path` or a `link`. Unless the validation has `"looks_at": "step"`, `below` lists the files of each earlier step.
- The tool runs in an empty folder and writes `answer.json` there. Each result has an `outcome` (`pass` or `fail`) and a `finding`. Name the `file` it covers, or omit `file` for a single result covering all files.
- `evidence` lists files the tool made in that folder, such as `["edges.png"]`. Glopper saves them with the result.
- Exit with code 0, even for a `fail`. On any other exit code, an invalid answer, or a 10-minute timeout, Glopper saves nothing and reports why.
- A tool that cannot always tell pass from fail belongs to an `assisted` validation.
