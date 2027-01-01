## Essentials

Every project can have **tasks** (units of work) and **epics** (larger goals that group them).

Give each agent user the guide for its job:

- `essentials/producing` — a Producer who plans work and coordinates other agents.
- `essentials/tasks` — plain tasks such as code or text.
- `essentials/extending` (plus `essentials/work-types`, `essentials/tools-validations`, `essentials/writing-guides`, `essentials/properties`, `essentials/file-types`, `essentials/page`, `essentials/building-on` as needed) — writing an extension, or project tools, validations, and guides.
- `essentials/reviewing` — every reviewer (plain tasks and work with stages).
- `essentials/making` — only once an extension adds work with stages.

**Suggested setup:** Producer (optional) → Maker (such as Page builder) → its own reviewer (such as Page builder reviewer).

- Usually a person talks directly to a maker. For several things at once, switch to a Producer user (its own `--by` name) and launch a subagent for each task.
- Give each maker its own reviewer on the team, with the maker as its manager.
- Each maker starts its own review, with or without a Producer: launch a fresh agent as its reviewer (never yourself under another name) with the request and files, not your opinion.
- **Tool builder (optional):** add one when a project builds its own tools, validations, or guides, with `essentials/tools-validations` and `essentials/writing-guides` (plus any extension guides if the project writes an extension) and its own reviewer. Never use the same user as a maker whose work those tools and validations cover.
