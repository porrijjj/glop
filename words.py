"""Every name and sentence of the `glop` command. To rename a command or an option, change it in NAMES. Nothing else spells one out.

A name in braces, such as {find} or {--by}, is replaced by what people type for it.
"""
import re

from status import INFO

NAMES = {name: name for name in (
    "find", "show", "add", "set", "move", "assign", "tool", "hand-in", "validation", "result", "review", "comment", "reply", "resolve", "reopen", "paste", "sync", "help",
    "--against", "--all", "--area", "--asset", "--assignee", "--attach", "--branch", "--by", "--collection", "--description", "--epic", "--evidence", "--file", "--for", "--help", "--id", "--in", "--info", "--mentions",
    "--note", "--on", "--part", "--project", "--pull-request", "--requested-by", "--revision", "--stage", "--status", "--tag", "--type", "--use", "--watch", "--where")}
NOBODY, NONE = "nobody", "none"  # what takes an assignee or a value away

# For each command: what goes after it, what it does in one line, an example, and what else its help says.
COMMANDS = {
    "find": ("[WORDS]", "List tasks, epics and assets", "{find} lantern --status-category open", """
Without words, lists everything: open first, then newest.

  --PROPERTY VALUE      Match a property, as in Filter (e.g. {--assignee} theo, {--type} epic). Repeat for any of
                        several values
  {--collection} NAME     Search a skill's collection instead (e.g. recipes.spices). An unknown NAME lists them all
  {--all}                 Show all matches, not only the first {most}"""),
    "show": ("NAME", "Show all you need to start on one", "{show} pier-lanterns", """
Shows the newest open comment, and every open one on a file. An epic shows its open work. An asset shows where
each step stands, and the tools and validations for what can be done now.
An asset is shown as it is in the project's main copy, so work that is only in a worktree is not there yet.
Records from {find} {--collection} use the ID shown there and are read-only.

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
  {--by} NAME             Who adds it
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated
  --PROPERTY VALUE      Any property of the project, such as --priority must

Assets
  {--type} TYPE           Its asset type. Required
  {--in} FOLDER           Parent folder, relative to the project. Required
  {--tag} TAG             Can be repeated
  {--description} TEXT    What it is for
  {--id} ID               A short ID. Made from the name when left out
  {--area} AREA           Its area, when more than one has that asset type

Use - for any text to read from standard input."""),
    "set": ("NAME", "Change its description, branch, pull request or a property", """{set} pier-lanterns {--branch} pier-lanterns --due 2027-01-04
{set} lantern --size small""", """
  {--description} TEXT    What is wanted. Change it when something is decided
  {--branch} BRANCH       The Git branch its changes are on, for a task or epic
  {--pull-request} LINK   The address of its pull request, for a task or epic
  --PROPERTY VALUE      Any property of the project, such as --priority must. For an asset, a tag group and
                        the tag to choose, such as --size small. Repeat when the group allows several
                        (such as --tags). Replaces the asset's current tags in that group

Use {none} to clear a value, or - to read text from standard input."""),
    "move": ("NAME STATUS [WHY]", "Move a task or epic to another status, or cancel something", """{move} pier-lanterns in-review
{move} lantern canceled "The boat has its own light." {--by} Iris""", """
An asset's status follows from its files and reviews. Only canceled can be set here. Use {reopen} to resume it.

  WHY                   The reason, required for canceled. On a task or epic it is saved as a comment
  {--by} NAME             Who moves it, or who decided to cancel it. Required for canceled
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated"""),
    "assign": ("NAME USER", "Say who is working on a task or epic", """{assign} pier-lanterns "Level builder"
{assign} pier-lanterns {nobody}""", """
USER is a team user, or {nobody} to clear the assignee.

  {--by} NAME             Who assigns it
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated"""),
    "tool": ("[ID ...]", "List the tools, or run one", """{tool} {--for} lantern
{tool} size-check glass.png""", """
With an ID it runs that tool from the folder you are in, and everything after the ID goes to the tool.
`glop {help} {tool} ID` says what one does and what to write after it.

  {--for} ASSET           Tools for what can be done on ASSET now
  {--stage} STAGE         With {--for}, the tools for that stage. Without it, all tools for a stage
  --PROPERTY VALUE      Match a property, as in Filter (e.g. --asset-type prop)"""),
    "hand-in": ("ASSET FILES", "Hand in the files of a stage or part", """{hand-in} lantern shape/lantern.png {--by} Theo
{hand-in} lantern body.png {--stage} detail {--part} body {--attach} body-source.zip {--by} Theo""", """
Replaces all files previously handed in for that step. Prior reviews stay in Activity.
Files must be inside the asset's folder in the project's main copy. Stages that allow links also accept web addresses.

  {--by} NAME             Who made them. Required
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated
  {--stage} STAGE         The stage, when more than one can be handed in now
  {--part} PART           The part, when they are not for the whole asset
  {--attach} FILE         A file that belongs with them, such as its working source file. Can be repeated
  {--note} TEXT           What a reviewer has to know"""),
    "validation": ("[ID]", "List the validations, or explain one", """{validation} {--for} lantern
{validation} outline""", """
  {--for} ASSET           Validations for what can be done on ASSET now, with current outcomes
  {--stage} STAGE         With {--for}, the validations for that stage. Without it, all validations for a stage
  --PROPERTY VALUE      Match a property, as in Filter (e.g. --asset-type prop)"""),
    "result": ("ASSET ID OUTCOME TEXT", "Record what a validation found", """{result} lantern outline fail "The front is 4 mm too wide." {--revision} 3fa9c1d2 {--evidence} front.png
{result} lantern outline pass "The back matches." {--revision} 3fa9c1d2 {--where} back {--evidence} back.png {--against} reference/lantern.png""", """
ID is a validation, as in `glop {validation} {--for} ASSET`. OUTCOME is pass, fail or open. TEXT says what was seen or measured.
Repeating the same validation, {--file} and {--where} replaces the earlier result.
Use distinct {--where} values for separate findings.

  {--revision} REVISION   Revision from `glop {show}`. Required
  {--by} NAME             Who found it
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated
  {--evidence} FILE       A saved file that shows it. One from outside the asset's folder is copied into evidence/. Can be repeated
  {--against} FILE        The reference the evidence is compared with: a file handed in here or before, or other evidence
  {--file} FILE           Handed-in file it applies to, if not the whole step
  {--where} PLACE         The place it is about
  {--stage} STAGE         The stage, when more than one is in review
  {--part} PART           The part, when it is not about the whole asset"""),
    "review": ("ASSET VERDICT TEXT", "Approve, or ask for changes", """{review} lantern approved "Matches the sketch from all sides." {--revision} 3fa9c1d2 {--by} Iris
{review} lantern needs-changes "Make the ring wide enough for a glove." {--revision} 3fa9c1d2 {--by} Iris""", """
Only for someone who looked at the files, never their maker. VERDICT is approved or needs-changes. TEXT is what they say.
It covers the results recorded so far, so look at those first. An approval that would not count yet is refused.

  {--by} NAME             Who reviewed the files. Required
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated
  {--revision} REVISION   Revision from `glop {show}`. Required
  {--evidence} FILE       A saved file that shows what they saw. Can be repeated
  {--type} TYPE           person or agent, for someone who is not on the team
  {--stage} STAGE         The stage, when more than one is in review
  {--part} PART           The part, when it is not about the whole asset"""),
    "comment": ("NAME TEXT", "Write a comment", """{comment} pier-lanterns "The last post is too close to the stairs." {--by} Theo
{comment} lantern "Add a small dent on the rim." {--on} glass.png {--by} Iris""", """
For a question, a decision, a finding or a result. The status already says that someone is working on it.

  {--by} NAME             Who writes it. Required
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated
  {--file} PATH           A file to show with it, relative to the tasks folder or the asset's folder. Can be repeated
  {--on} FILE             On an asset, the file the comment is about. Without it, it is about the whole asset

Use - for TEXT to read from standard input."""),
    "reply": ("NAME ID TEXT", "Reply to a comment", """{reply} lantern grip "Leather or cord?" {--by} Theo""", """
ID is the first word of the comment in `glop {show}`.

  {--by} NAME             Who writes it. Required
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated"""),
    "resolve": ("NAME ID [TEXT]", "Resolve a comment", """{resolve} lantern too-wide "Narrowed the glass by 4 mm." {--by} Theo""", """
ID is the first word of the comment in `glop {show}`. TEXT says what changed, when that is not clear by itself.

  {--by} NAME             Who writes it. Required
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated"""),
    "reopen": ("NAME [ID] [TEXT]", "Reopen a comment, or resume a canceled asset", """{reopen} lantern too-wide "Still touches on the left." {--by} Iris
{reopen} lantern""", """
With only NAME, resumes a canceled asset where it left off.
ID is the first word of the comment in `glop {show} NAME {--all}`, and TEXT says why.

  {--by} NAME             Who does it. Required for a comment
  {--info} NAME=VALUE     What else is known about it: {info}. Can be repeated"""),
    "paste": ("[FILE]", "Save comments copied from the dashboard", "{paste} copied.txt", """
FILE holds the copied text. Without it, reads standard input. The text names the tasks, epics and assets itself. Safe to paste twice.

  {--by} NAME             Who wrote them, when you know it"""),
    "sync": ("", "Update the dashboard from the project's files", """{sync}
{sync} {--project} my-game""", """
Other commands sync automatically; use this when files changed outside glop.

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

Making an asset
{tool}
{hand-in}

Reviewing an asset
{validation}
{result}
{review}

Comments
{comment}
{reply}
{resolve}
{reopen}
{paste}

{sync}
{help}

NAME is an ID, name, or enough of either to match one record. Quote spaces.
Every change goes to the project's main copy, even from a worktree, and syncs the dashboard.

{--by} names who acts (a team user or any name), and {--info} NAME=VALUE says what else is known: {info}.
An agent sets GLOP_BY and GLOP_INFO once per session, as in GLOP_INFO="{session}". glop adds what it can detect."""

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
    "comment": "{id}, {by}, {date}: {text}",
    "step": "{step}: {status}",
    "review": "{by}: {text}",
    "finding": "{validation}, {outcome}: {text}",
    "handed": "Revision {revision} by {by}: {files}",
    "last-review": "Last review, {by}, {date}, {verdict}: {text}",
    "canceled": "Canceled by {by}, {date}: {why}",
    "resume": "Resume: glop {reopen} {id}",
    "choose": "Choose a tag for {group}: {about}",
    "choice": "{id}: {about}",
    "choose-how": "glop {set} {name} --{group} TAG",
    "note": "Note: {text}",
    "waiting": "Waiting: {steps}",
    "finished": "Done: {steps}",
    "on-file": "{id}, {by} on {file}: {text}",
    "at-spot": "{id}, {by} on {file} ({spot}): {text}",
    "answer": "{by}: {text}",
    "resolved": "Resolved by {by}: {text}",
    "resolved-only": "Resolved by {by}",
    "reopened-by": "Reopened by {by}: {text}",
    "reopened-by-only": "Reopened by {by}",
    "changed-since": "{file} (changed since)",
    "unknown-user": "unknown",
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
    "fits-tags": "For {types} at {stages}, with tags: {tags}.",
    "no-script": "{name} has no script at {file}.",
    "no-stage": "{name} has no stage {stage}. Use {names}.",
    # What a change answers
    "added": "Added {row}",
    "moved": "{name}: {old} to {new}",
    "already": "{name} is already {status}.",
    "assigned": "{name}: assigned to {who}",
    "unassigned": "{name}: assignee removed",
    "changed": "{name}: {what} changed",
    "canceled-now": "{name} canceled",
    "reopened": "{name} resumed",
    "handed-in": "{name}: {step} handed in, revision {revision}",
    "same-files": "{name}: these files are already handed in at {step}, revision {revision}",
    "left-out": "No longer handed in: {files}",
    "result": "{name}: {validation} recorded at {step}, {outcome}",
    "review-again": "Replaced a result seen by {by}; needs a new review.",
    "kept-as": "{file} is saved as {place}",
    "approved": "{name}: {step} approved by {by}{covers}",
    "needs changes": "{name}: {by} asked for changes at {step}{covers}",
    "covers": ", with {names}",
    "commented": "Comment added to {name}",
    "commented-on": "Comment added to {name}: {step}",
    "reply": "Replied to {id} on {name}",
    "resolve": "Resolved {id} on {name}",
    "reopen": "Reopened {id} on {name}",
    "pasted": "{name}: {what}",
    "new-comments": ("1 comment added", "{n} comments added"),
    "nothing-new": "nothing new",
    "synced": "Dashboard synced: {page}",
    "long": "That is {n} words. About 80 is easier to start from.",
    # What is wrong
    "no-command": "Unknown command {name}. See glop {help}.",
    "lacks": "{command} needs {word}. See glop {help} {command}.",
    "too-many": "{command} takes {words}, so put quotes around spaces. See glop {help} {command}.",
    "takes-nothing": "{command} doesn't take {word}. See glop {help} {command}.",
    "no-option": "{command} has no {option}. See glop {help} {command}.",
    "no-value": "{option} needs a value. See glop {help} {command}.",
    "needs": "{command} needs {option}. See glop {help} {command}.",
    "once": "{option} takes one value. See glop {help} {command}.",
    "no-project": "No project with a dashboard found here. Move to one or pass {--project} FOLDER. A new one starts with glop {sync} {--project} FOLDER.",
    "no-dashboard": "{folder} has no dashboard yet. If it is your project, run this first: glop {sync} {--project} \"{folder}\"",
    "no-folder": "{folder} is not a folder.",
    "no-glop": "The main copy of this project has no glop command yet, so update it first.",
    "no-skill": "No skill with tools or validations on this dashboard.",
    "other-version": "Another version of glop runs this dashboard, so update the older one.",
    "not-synced": "Saved, but the dashboard is not synced: {text}",
    "unknown": "Nothing is called {name}.",
    "nearest": "Nothing is called {name}. Nearest: {ids}",
    "several": "{name} matches {n}:",
    "no-collection": ("Unknown collection {name}. Use {names}.", "No skill on this dashboard adds a collection."),
    "only-shown": "{name} comes from a skill, so glop can only show it.",
    "asset-status": "{name} is an asset, so its status follows from its files and reviews. Only canceled can be set.",
    "why": "Moving to {status} requires WHY (the reason). See glop {help} {move}.",
    "no-why": "{move} takes a reason only for canceled. Use {comment} for anything else.",
    "was-canceled": "{name} was canceled by {by}: {why}",
    "not-canceled": "{name} is not canceled.",
    "not-asset": "{name} is not an asset. Use glop {move} to change its status.",
    "no-part": ("{name} has no part {part}. Use {names}.", "{name} has no parts."),
    "no-step": "{name} has nothing planned for {step}. Use {names}.",
    "which-step": "Matches {n} steps of {name}. Add {--stage}: {steps}",
    "nothing-to-judge": "Nothing on {name} is ready to review.",
    "part-of": "{part} of {name}",
    "as-a-whole": "{name} as a whole",
    "parts-can": "Add {--part} for one that can: {names}",
    "not-here": ("{validation} is not for {step} of {name}. Use {names}.", "{step} of {name} has no validations."),
    "no-evidence": "{validation} needs evidence, so add {--evidence} FILE.",
    "alone-against": "{--against} requires {--evidence}.",
    "no-outcome": "{outcome} is not an outcome. Use {names}.",
    "no-verdict": "{verdict} is not a verdict. Use {names}.",
    "types-of-user": "{type} is not a user type. Use {names}.",
    "person-or-agent": "{name} is not on the team. Pass {--type} person or {--type} agent.",
    "other-type": "{name} is on the team as {type}, so leave out {--type}.",
    "no-info": "{option} takes NAME=VALUE with one of the names {names}, not {given}.",
    "would-not-count": "Not saved; approval would not count: {why}.",
    "asset-only-tasks": "{name} is an asset; {command} is only for tasks and epics.",
    "task-only-assets": "{name} is not an asset; {command} is only for the files of an asset.",
    "wrong-type": "{name} is not {type}.",
    "no-status": "{status} is not a status. Use {names}.",
    "no-user": ("{name} is not on the team. Use {names}.", "{name} is not on the team, and neither is anyone else. See team.json."),
    "no-property": ("Unknown property {name}. Use {names}.", "No filterable properties here."),
    "no-choice": ("{value} is not a value of {name}. Use {names}.", "{name} has no values to choose from."),
    "wrong-kind": "{name} needs a {kind}, not {value}.",
    "nothing-to-set": "Say what to change. See glop {help} {set}.",
    "types": "TYPE is task, epic or asset, not {type}.",
    "no-tasks": "No tasks.json in this project yet.",
    "bad-id": "Invalid ID {id}. Use a-z, 0-9 and hyphens with {--id}.",
    "taken": "{id} is already there, so give this one another ID with {--id}.",
    "no-asset-type": ("{type} is not an asset type. Use {names}.", "No skill on this dashboard has asset types for this."),
    "several-areas": "Multiple areas define {type}. Add {--area} with {names}.",
    "outside": "{folder} is outside the project.",
    "no-tag": ("{tag} is not a tag for {type}. Use {names}.", "{type} has no tags."),
    "no-file": ("{name} has no file {file}. Use {names}.", "{name} has no files to choose from here."),
    "doubled": "{id} is the ID of {n} assets, so give all but one another ID first: {names}.",
    "not-that": "{value} doesn't fit {option}. {rule}",
    "no-text": "{file} is not a text file.",
    "not-pasted": "{name}: not saved. {text}",
}
FIXED = {"nobody": NOBODY, "none": NONE, "most": "20", "info": ", ".join(INFO), "session": ", ".join(f"{id}=..." for id in INFO)}


def fill(text, /, **values):
    """Put names and values into a sentence. A name it doesn't know stays as it is."""
    known = {**NAMES, **FIXED, **values}
    return re.sub(r"\{([a-z-]+)\}", lambda m: str(known.get(m[1], m[0])), text)


def say(id, /, **values):
    """A sentence. One that offers `names` to use can have another for when there are none."""
    text = SAY[id]
    return fill(text if isinstance(text, str) else text[not values["names"]], **values)


def count(id, n):
    """So many of something, in words."""
    return fill(SAY[id][n != 1], n=n)


def usage(command):
    return f"{NAMES[command]} {COMMANDS[command][0]}".rstrip()


def help_for(command=None):
    if not command:
        return fill(re.sub(r"(?m)^\{([a-z-]+)\}$", lambda m: f"  {usage(m[1]):29} {COMMANDS[m[1]][1]}", HELP))
    _, line, example, more = COMMANDS[command]
    return "\n".join([f"glop {usage(command)}", f"{line}.", *([fill(more)] if more else []), "", *(f"glop {fill(e)}" for e in example.split("\n"))])
