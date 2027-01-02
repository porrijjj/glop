# Making work with stages

Each type of work that goes through stages comes from an extension, such as an asset or a story.

## Before you begin

1. Run `glopper show NAME` to view each open stage's goal, completion criteria, next actions, and matching tools and validations, along with the files and last review of earlier steps that are Done. Long notes and reviews are shortened, followed by the command to show them in full.
2. Run `glopper show NAME --stage STAGE` to see one step in full with its last review, even when it is done. Add `--part PART` for a part. Earlier revisions appear as one line each; add `--revision REVISION` to open one in full.
3. Read any project or extension guides that fit this work. `glopper guide` lists them and says when to read each.
4. Read the open comments and the last review. They tell you what to change first.
5. Run `glopper assign NAME USER` to assign yourself to the step if it is not already assigned to you.

Start the description with the request in the requester's own words (without personal details), and add later requests there too—reviewers do not see comments at first.

The assignee of a step is whoever acts next. When set to In review, that is whoever last reviewed the step; with Needs changes, it goes back to whoever set it to In review. If no one has done that yet, it defaults to whoever added the record.

## While you work

- `glopper attach`, `glopper result`, `glopper assign`, and `glopper move` use the only open step of the whole record. Pick another with `--stage STAGE`, and always name a part with `--part PART`.
- Set the step to In progress when you start: `glopper move NAME in-progress`.
- If only a looser rule or validation would let your work pass, stop and ask.
- Keep your files in the record's folder. For an asset, that is the folder in the project that it was added with. Most other types use `made/` inside the record's own folder in `glopper/`.
- `glopper attach NAME FILES` adds files to the step so everyone sees them on the dashboard. Attach early: it never changes the status. Existing files stay attached, except in a single-file stage where a new file replaces the current one.
- Files that an attached file needs—such as a material's pictures—are attached with it as supporting files. The command lists them and names any that are missing.
- Add supporting files, such as the working file a model was exported from, with `--supporting`.
- Record external sources and licenses with `--file-info`. Always credit third-party material.
- `glopper detach NAME FILES` removes files from the step without deleting them from disk.
- `glopper tools ID` shows details for a tool, and `glopper tool ID` runs it.
- `glopper choices PROPERTY` explains when to pick each choice of a property.
- `glopper add-part NAME PART STAGES` adds a part that is made and reviewed on its own.
- `glopper plan NAME STAGE` adds an optional stage. Use `--after STEP` to add extra dependencies beyond the default stage order, or `--part PART --after none` to let one part start without waiting for the whole when the extension requires it.
- `glopper plan NAME STAGE --uses OTHER/STAGE` uses files from another record's stage without copying them (for example, a rig used by an animation). The step waits until that stage is Done and shows as Changed if its files later change. With `--uses OTHER`, it uses the same stage of `OTHER` and needs no files of its own; attach files of your own if you want both, and it then needs its own review.
- When only one part needs new files in an earlier stage, add that stage to the part with `glopper set-part NAME PART --stages STAGE` (repeat `--stages` for every stage the part has, since it replaces the list). Attach the files to the part instead of the whole record so the other parts do not need a new review. They wait until the new files and the whole stage are reviewed, then return to Done on their own. The part's next stage then depends only on its own files in `STAGE`. To make it follow the whole record's files too, run `glopper plan NAME NEXT-STAGE --part PART --after STAGE`.

Whoever attaches a file counts as one of its makers, and so does whoever edits it and sets the step to In review. Makers cannot review those files.

## Ask for a review

`glopper move NAME in-review NOTE` asks for a review of the step's current files. Fix every fault you can see first. In `NOTE`, say what you ran, what you only read, and what you skipped. If you skipped an optional validation or fitting tool, say why and what you used instead.

Name the reviewer with `--assignee USER` (you can omit it if someone else has already reviewed the step). `glopper show` tells you when a reviewer must be named, such as when you added the record yourself. If nobody on the team can review the step, leave it In review—a person or a separate agent (never the maker under another name) can review it once they are on the team too (`glopper onboard` says how to join).

Do not change the files while the step is In review, or nobody can set it to Done. If something has to change, set it to In progress first.

## A new version

Never copy a record's folder to continue somewhere else. Glopper does not know about the copy, so nobody sees it or can review it.

- **A new version or new request:** set each affected stage to In progress with `glopper move NAME in-progress --stage STAGE` (a new request does not reopen a Done stage by itself). If someone else last set it to In review, add `--assignee USER` with your own name, or the step goes to them. Earlier files, reviews, and results stay in Activity.
- **Another version from the same start:** `glopper fork NAME STAGE FOLDER` adds new work (omit `FOLDER` unless its type keeps its files in the project) that uses every stage of `NAME` before `STAGE`. You make the rest from `STAGE` on. If a used stage changes later, what you built on it shows Changed.

When the files of a Done stage or an earlier stage change, the stage shows as Changed and needs another review. If its own files have not changed since it was last Done, `glopper show` says so. See whether they need updating before you set it to In review. Some stages depend only on the stage directly before them, so changes further back do not mark them Changed.

## Stages without a review

Some stages need no review, and `glopper show` says so. Attach their files as usual if they have any, then set the stage to Done yourself with `glopper move NAME done --stage STAGE`. It stays Done until someone sets another status, even if its files change.

## Record the results

`glopper validation ID` explains what a validation proves. Record your finding with `glopper result NAME VALIDATION OUTCOME FINDING --revision REVISION`. `glopper show` gives the revision.

- You can record results yourself or leave them to the reviewer.
- Where `glopper show` says to run a validation with `glopper validate`, a tool decides it and you cannot record it by hand. Run `glopper validate NAME` once your files are attached, before asking for a review—it runs every missing one at once. Add `VALIDATION` to run or re-run a single validation. If the tool is wrong about your work, explain why in your note when you set the step to In review. Only a reviewer can override it.
- Record the outcome you saw, including `fail`. Use `open` only for what you cannot settle yourself, never for a fault you can see. A crash or no output is never a `pass`.
- A result never changes the status, not even a `fail`.
- Write how you ran the validation and what you saw or measured, and add a file showing it with `--evidence` so a reviewer can judge the result.
- A result counts as long as the files it covers stay the same. Changing a step's own files always requires new results.

You cannot review your own work. Report that it is In review and leave the review to someone else.
