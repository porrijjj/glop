"""Every name and sentence of the `glop` command. To rename a command or an option, change it in NAMES. Nothing else spells one out.

A name in braces, such as {find} or {--by}, is replaced by what people type for it.
"""
import re

NAMES = {name: name for name in (
    "find", "show", "add", "set", "move", "assign", "tool", "validation", "comment", "reply", "resolve", "reopen", "paste", "sync", "help",
    "--all", "--area", "--asset", "--assignee", "--branch", "--by", "--collection", "--description", "--epic", "--file", "--for", "--help", "--id", "--in", "--mentions",
    "--on", "--project", "--pull-request", "--requested-by", "--stage", "--status", "--tag", "--type", "--use", "--watch")}
NOBODY, NONE = "nobody", "none"  # what takes an assignee or a value away

# For each command: what goes after it, what it does in one line, an example, and what else its help says.
COMMANDS = {
    "find": ("[WORDS]", "List tasks, epics and assets", "{find} lantern {--status} not-done", """
Without words it lists everything, what is not done first, then the newest.

  --PROPERTY VALUE      Only those with this value, as in Filter on the dashboard, such as {--assignee} theo
                        or {--type} epic. Repeat it and any of the values will do
  {--collection} NAME     Look in one that a skill adds instead, such as recipes.spices. A wrong NAME lists them all
  {--all}                 All of them, not only the first {most}"""),
    "show": ("NAME", "Show all you need to start on one", "{show} pier-lanterns", """
A task shows its newest comment, and an epic the work that is not done. An asset shows where each step stands,
its open comments, and the tools and validations for what can be done now.
An asset is shown as it is in the project's main copy, so work that is only in a worktree is not there yet.
What {find} {--collection} lists goes by the ID it has there. It can only be shown, never changed.

  {--all}                 Every comment, every file and all work under an epic"""),
    "add": ("TYPE NAME", "Add a task, epic or asset", """{add} task "Hang lanterns at the market" {--requested-by} Theo {--epic} dress-the-harbor
{add} asset "Market lantern" {--type} prop {--in} assets/props""", """
TYPE is task, epic or asset.

Tasks and epics
  {--requested-by} NAME   Who asked for it. Required
  {--description} TEXT    What is wanted, in about 80 words. How it is built goes in a comment
  {--epic} NAME           The epic a task belongs to
  {--assignee} USER       Who is working on it now
  {--status} STATUS       Where it starts. The project's first status when left out
  {--mentions} ASSET      An asset a task is about. Can be repeated
  {--asset} ASSET         An asset that belongs to an epic. Can be repeated
  {--branch} BRANCH       The Git branch its changes are on
  {--pull-request} LINK   The address of its pull request
  {--id} ID               A short ID. Made from the name when left out
  --PROPERTY VALUE      Any property of the project, such as --priority must

Assets
  {--type} TYPE           Its asset type. Required
  {--in} FOLDER           The folder its own folder goes in, from the project's. Required
  {--tag} TAG             Can be repeated
  {--description} TEXT    What it is for
  {--id} ID               A short ID. Made from the name when left out
  {--area} AREA           Its area, when more than one has that asset type

A - in place of a text reads it from standard input."""),
    "set": ("NAME", "Change its description, branch, pull request or a property", "{set} pier-lanterns {--branch} pier-lanterns --due 2027-01-04", """
For tasks and epics.

  {--description} TEXT    What is wanted. Change it when something is decided
  {--branch} BRANCH       The Git branch its changes are on
  {--pull-request} LINK   The address of its pull request
  --PROPERTY VALUE      Any property of the project, such as --priority must

{none} as a value takes it away. A - in place of a text reads it from standard input."""),
    "move": ("NAME STATUS", "Move a task or epic to another status", "{move} pier-lanterns in-review", """
The status of an asset follows from its files and reviews, so nobody can set it."""),
    "assign": ("NAME USER", "Say who is working on a task or epic", """{assign} pier-lanterns "Level builder"
{assign} pier-lanterns {nobody}""", """
USER is someone on the project's team, or {nobody} to take the assignee away."""),
    "tool": ("[ID ...]", "List the tools, or run one", """{tool} {--for} lantern
{tool} size-check glass.png""", """
With an ID it runs that tool from the folder you are in, and everything after the ID goes to the tool.
`glop {help} {tool} ID` says what one does and what to write after it.

  {--for} ASSET           Only the tools that fit an asset, for what can be done on it now
  {--stage} STAGE         With {--for}, the tools for that stage. Without it, all tools for a stage
  --PROPERTY VALUE      Only those with this value, as in Filter on the dashboard, such as --asset-type prop"""),
    "validation": ("[ID]", "List the validations, or explain one", """{validation} {--for} lantern
{validation} outline""", """
  {--for} ASSET           Only the validations an asset needs, for what can be done on it now, and how each went
  {--stage} STAGE         With {--for}, the validations for that stage. Without it, all validations for a stage
  --PROPERTY VALUE      Only those with this value, as in Filter on the dashboard, such as --asset-type prop"""),
    "comment": ("NAME TEXT", "Write a comment", """{comment} pier-lanterns "The last post is too close to the stairs." {--by} Theo
{comment} lantern "Add a small dent on the rim." {--on} glass.png {--by} Iris""", """
For a question, a decision, a finding or a result. The status already says that someone is working on it.

  {--by} NAME             Who writes it. Required
  {--file} PATH           On a task or epic, a file to show with it. The path starts from the folder of the tasks. Can be repeated
  {--on} FILE             On an asset, the file it is about. Required there

A - in place of TEXT reads it from standard input."""),
    "reply": ("NAME ID TEXT", "Answer a comment on a file", """{reply} lantern grip "Leather or cord?" {--by} Theo""", """
ID is the first word of the comment in `glop {show}`.

  {--by} NAME             Who writes it. Required"""),
    "resolve": ("NAME ID TEXT", "Resolve a comment, saying what changed", """{resolve} lantern too-wide "Narrowed the glass by 4 mm." {--by} Theo""", """
ID is the first word of the comment in `glop {show}`.

  {--by} NAME             Who writes it. Required"""),
    "reopen": ("NAME ID TEXT", "Open a comment again, saying why", """{reopen} lantern too-wide "Still touches on the left." {--by} Iris""", """
ID is the first word of the comment in `glop {show} NAME {--all}`.

  {--by} NAME             Who writes it. Required"""),
    "paste": ("", "Save comments copied from the dashboard", "{paste} < copied.txt", """
Reads the copied text from standard input. It says itself which tasks and assets it is for. Pasted twice, it is saved once.

  {--by} NAME             Who wrote them. {reviewer} when left out"""),
    "sync": ("", "Bring the dashboard in line with the project's files", """{sync}
{sync} {--project} my-game""", """
Every other command does this by itself, so it is for when files changed another way.

  {--project} FOLDER      Where the project is. Needed the first time, while it has no dashboard yet
  {--watch}               Keep doing it as files change, until nothing has changed for two hours
  {--use} FOLDER          A skill or extension to add. Can be repeated"""),
    "help": ("[COMMAND]", "Explain one command", """{help} {move}
{help} {tool} size-check""", """
{--help} or -h after any command does the same."""),
}
HELP = """glop finds and updates a project's tasks, epics and assets, and runs the tools that make them.

Tasks and assets
{find}
{show}
{add}
{set}
{move}
{assign}

Making and reviewing an asset
{tool}
{validation}

Comments
{comment}
{reply}
{resolve}
{reopen}
{paste}

{sync}
{help}

NAME is a name, an ID, or enough of one to fit nothing else. Put quotes around spaces.
Every change goes to the project's main copy, also from a worktree, and syncs the dashboard."""

SAY = {
    # Lists
    "row": "{id}: {name} ({facts})",
    "row-plain": "{id}: {name}",
    "more": "{n} more ({--all})",
    "nothing": "Nothing found.",
    # What `show` says
    "requested": "Requested by {who}.",
    "epic": "Epic: {names}.",
    "branch": "Branch {branch}.",
    "pull-request": "Pull request {link}.",
    "value": "{name} {value}",
    "about": "About {assets}",
    "missing": "{id} (missing)",
    "problem": "Problem: {text}",
    "done-of": "{done} of {all} done",
    "comment": "{by}, {date}: {text}",
    "step": "{step}: {status}",
    "review": "{by}: {text}",
    "result": "{validation}, {outcome}: {text}",
    "note": "Note: {text}",
    "waiting": "Waiting: {steps}",
    "finished": "Done: {steps}",
    "on-file": "{id}, {by} on {file}: {text}",
    "at-spot": "{id}, {by} on {file} ({spot}): {text}",
    "answer": "{by}: {text}",
    "resolved": "Resolved by {by}: {text}",
    "changed-since": "{file}, changed since",
    "older": ("1 older comment", "{n} older comments"),
    "settled": ("1 resolved comment", "{n} resolved comments"),
    "files": ("1 file", "{n} files"),
    "tail": "{parts} ({--all})",
    "files-in": "Files in {folder}",
    # Tools and validations
    "now-for": "For {stages}",
    "nothing-now": "Nothing can be done on {name} now.",
    "tools-now": "Tools for {stages}: {ids}. See glop {tool} {--for} {name}.",
    "validations-now": "Validations for {stages}",
    "optional-now": "Optional: {ids}. See glop {validation} {--for} {name}.",
    "tool": "{id}: {use}",
    "run": "glop {tool} {id} {args}",
    "validation": "{id}, {needs}: {proves}",
    "required": "required",
    "optional": "optional",
    "evidence": "with evidence",
    "went": "{step}: {outcome}",
    "no-result": "no result",
    "whole": "Whole asset",
    "on-both": "On the whole asset and on parts.",
    "on-whole": "On the whole asset.",
    "on-part": "On parts.",
    "fits": "For {types} at {stages}.",
    "fits-tags": "For {types} at {stages}, with the tag {tags}.",
    "no-script": "{name} has no script at {file}.",
    "no-stage": "{name} has no stage {stage}. Use {names}.",
    # What a change answers
    "added": "Added {row}",
    "moved": "{name}: {old} to {new}",
    "already": "{name} is already {status}.",
    "assigned": "{name}: assigned to {who}",
    "unassigned": "{name}: assignee removed",
    "changed": "{name}: {what} changed",
    "commented": "Comment added to {name}",
    "commented-on": "Comment added to {name}: {step}",
    "reply": "Replied to {id} on {name}",
    "resolve": "Resolved {id} on {name}",
    "reopen": "Reopened {id} on {name}",
    "pasted": "{name}: {what}",
    "new-comments": ("1 comment added", "{n} comments added"),
    "new-answers": ("1 answered", "{n} answered"),
    "nothing-new": "nothing new",
    "synced": "Dashboard synced: {page}",
    "long": "That is {n} words. About 80 is easier to start from.",
    # What is wrong
    "no-command": "There is no command {name}. See glop {help}.",
    "lacks": "{command} needs {word}. See glop {help} {command}.",
    "too-many": "{command} takes {words}, so put quotes around spaces. See glop {help} {command}.",
    "takes-nothing": "{command} doesn't take {word}. See glop {help} {command}.",
    "no-option": "{command} has no {option}. See glop {help} {command}.",
    "no-value": "{option} needs a value. See glop {help} {command}.",
    "needs": "{command} needs {option}. See glop {help} {command}.",
    "once": "{option} takes one value. See glop {help} {command}.",
    "no-project": "No project with a dashboard around this folder. Go to one, or name it with {--project} FOLDER.",
    "no-folder": "{folder} is not a folder.",
    "no-glop": "The main copy of this project has no glop command yet, so update it first.",
    "no-skill": "No skill with tools or validations on this dashboard.",
    "other-version": "Another version of glop runs this dashboard, so update the older one.",
    "not-synced": "Saved, but the dashboard is not synced: {text}",
    "unknown": "Nothing is called {name}.",
    "nearest": "Nothing is called {name}. Nearest: {ids}",
    "several": "{name} fits {n}:",
    "no-collection": "No skill adds a collection {name}. Use {names}.",
    "no-collections": "No skill on this dashboard adds a collection.",
    "only-shown": "{name} comes from a skill, so glop can only show it.",
    "asset-status": "{name} is an asset, so its status follows from its files and reviews.",
    "asset-only-tasks": "{name} is an asset, and {command} is only for tasks and epics.",
    "task-only-assets": "{name} is not an asset, and {command} is only for comments on an asset's files.",
    "wrong-type": "{name} is not {type}.",
    "no-status": "{status} is not a status. Use {names}.",
    "no-user": "{name} is not on the team. Use {names}.",
    "no-property": "There is no property {name}. Use {names}.",
    "no-properties": "These have no property to choose by.",
    "no-choice": "{value} is not a value of {name}. Use {names}.",
    "wrong-kind": "{value} is not a {kind}, which {name} needs.",
    "nothing-to-set": "Say what to change. See glop {help} {set}.",
    "types": "TYPE is task, epic or asset, not {type}.",
    "no-tasks": "This project has no tasks.json yet, so there is nowhere to add it.",
    "bad-id": "{id} can't be an ID. Give one of letters from a to z, numbers and hyphens with {--id}.",
    "taken": "{id} is already there, so give this one another ID with {--id}.",
    "no-asset-type": "{type} is not an asset type. Use {names}.",
    "several-areas": "More than one area has the asset type {type}, so add {--area} with {names}.",
    "outside": "{folder} is outside the project.",
    "no-tag": "{tag} is not a tag for {type}. Use {names}.",
    "no-tags": "{type} has no tags.",
    "no-file": "{name} has no file {file}. Use {names}.",
    "not-pasted": "{name}: not saved. {text}",
}
FIXED = {"nobody": NOBODY, "none": NONE, "reviewer": "Reviewer", "most": "20"}


def fill(text, /, **values):
    """Put names and values into a sentence. A name it doesn't know stays as it is."""
    known = {**NAMES, **FIXED, **values}
    return re.sub(r"\{([a-z-]+)\}", lambda m: str(known.get(m[1], m[0])), text)


def say(id, /, **values):
    return fill(SAY[id], **values)


def count(id, n):
    """So many of something, in words."""
    return fill(SAY[id][n != 1], n=n)


def usage(command):
    return f"{NAMES[command]} {COMMANDS[command][0]}".rstrip()


def help_for(command=None):
    if not command:
        return re.sub(r"(?m)^\{([a-z]+)\}$", lambda m: f"  {usage(m[1]):24} {COMMANDS[m[1]][1]}", HELP)
    _, line, example, more = COMMANDS[command]
    return "\n".join([f"glop {usage(command)}", f"{line}.", *([fill(more)] if more else []), "", *(f"glop {fill(e)}" for e in example.split("\n"))])
