## Essentials

Give each agent user the guide for its job:

- `essentials/tasks` — plain tasks such as code or text.
- `essentials/extending` — writing or editing a Glopper extension.
- `essentials/making` and `essentials/reviewing` — only once an extension adds work with stages, and on two separate users since nobody can review what they made.

**Suggested setup:** Producer (optional) → Maker (such as Page builder) → Reviewer.

- Usually a person talks directly to a maker. For several things at once, switch to a Producer user (its own `--by` name) and launch a subagent for each task.
- Each maker starts its own review, with or without a Producer: launch a fresh Reviewer agent (never yourself under another name) with the request and files, not your opinion.
- Share one Reviewer across makers whose reviews need the same guides. When a maker's work needs unrelated guides, or too many, add a reviewer just for that maker (such as Model reviewer) and set the maker as its manager.
