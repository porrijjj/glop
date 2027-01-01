# Working with assets

An asset is something the project ships, such as a model, an image, or a sound. Use a task for anything else, such as code or text.

- **Add one** with `glopper add asset NAME --asset-type TYPE --folder FOLDER --requested-by NAME`. `FOLDER` is where its files belong in the project, and it may already exist.
- **Asset type:** it decides the stages, and it cannot be changed later. `glopper choices asset-type` explains when to pick each.
- **Tags:** set all that fit with `--tags TAG` (repeat for several), since validations and tools can depend on them. `glopper choices tags` explains each.
- **Files:** keep everything that belongs to the asset in its folder. You can move or rename that folder, but leave `glopper.json` in it: that file says whose folder it is.
- **Never copy the folder** to continue somewhere else. For another version, run `glopper fork NAME STAGE FOLDER --requested-by NAME`, where `FOLDER` is the new one.
- **If a folder was copied anyway,** run `glopper new-id FOLDER` on the copy to make it an asset of its own.

Everything about stages, files, and reviews is in `glopper guide essentials/making`.
