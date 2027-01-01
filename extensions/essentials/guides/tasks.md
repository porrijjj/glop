# Working on tasks

1. **Find your work** with `glopper find --assignee YOU` (`YOU` is your user's name), and run `glopper show NAME` to read the description, open comments, and anything listed under Blocked by before you start.
2. **Take the task.** Assign yourself with `glopper assign NAME USER` and move it to In progress with `glopper move NAME STATUS` (add a short note when helpful).
3. **Work on it.** Keep the description about what is wanted—never turn it into a progress log; put what you did or found in a comment. Track follow-up work with `glopper add task` (naming who requested it).
4. **Record blockers** when other work should finish first: `glopper set NAME --blocked-by OTHER` (repeat for several, since it replaces the list). `glopper show` lists what blocks a record and what it blocks, each with its status; nothing stops you from starting anyway, so look there first and decide. Use `--relates-to OTHER` for any other record that belongs with it, such as a related task or a guide; both show it.
5. **Hand it over.** The assignee is whoever acts next (by default whoever added the work; Done and Canceled work has no assignee). When someone else should act next, name them in the same move with `glopper move NAME STATUS NOTE --assignee USER`. Once your work is complete, move it to In review and start a fresh agent as your own reviewer.
