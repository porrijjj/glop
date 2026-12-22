# Working on glop-core

Read [README.md](README.md) first. Keep this project small. Most requests belong in an area.

## Decide where a change goes

1. It concerns one asset: change that asset's data.
2. It concerns one area: change that area's lists, data or viewer.
3. Two areas need it today: propose it for the core.
4. Anything else: leave it out.

## When something doesn't fit

Stop and tell the user what doesn't fit and which rule is in the way. Wait for their decision. Don't work around it.

These are all workarounds:

- a condition on an asset, area or project name
- an optional field or setting that only one area uses
- loosening a schema or a test so existing data passes
- a copy of core code inside an area
- writing a status, or an approval nobody gave
- a second word for something in [words.json](words.json)

## Proposing a change

1. Branch from `main` in the copy of glop-core inside your project.
2. Commit only that change and open a pull request on glop-core. Say which areas need it and why it can't live in one of them.
3. Stop there. The user approves and merges it. Never merge it yourself or push to `main`.
4. Once merged, update the pin in your project. Other projects keep their version until they choose to update.

Never pin a commit that isn't on `main`. If your work depends on the change, wait for it.

## Changing the core

- Remove what the change replaces, in the same change.
- Add a test using the made-up area. Never use a real one.
- Changing what valid data looks like needs a new format number and the user's approval.
- Use the terms in words.json in code, data, screens and docs. A new term needs an entry there first.
