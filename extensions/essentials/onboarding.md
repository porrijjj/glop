## Essentials

Give each agent user the guide for its job:

- `essentials/tasks` — plain tasks such as code or text.
- `essentials/extending` — writing or editing a Glopper extension.
- `essentials/making` and `essentials/reviewing` — only once an extension adds work with stages, and on two separate users since nobody can review what they made.

**Suggested setup:** Producer (optional) → Maker (such as Page builder) → its own reviewer (such as Page builder reviewer).

- Usually a person talks directly to a maker. For several things at once, switch to a Producer user (its own `--by` name) and launch a subagent for each task.
- Give each maker its own reviewer on the team, with the maker as its manager.
- Each maker starts its own review, with or without a Producer: launch a fresh agent as its reviewer (never yourself under another name) with the request and files, not your opinion.
