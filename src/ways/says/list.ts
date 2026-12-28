/** What a command says for each answer. TypeScript refuses a call without one. */
import type { AnyCall, Given, InProject, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { archivedText, commentText, describedText, recordText, secondText } from './changed.ts';
import { fileText } from './file.ts';
import { findText } from './find.ts';
import { addPartText, planText, removePartText, setPartText, unplanText } from './parts.ts';
import { choicesText, projectText, toolsText, validationText, youText } from './project.ts';
import { showText } from './show.ts';
import { assignText, handInText, liveText, moveText, resultText, reviewText } from './step.ts';

type All = typeof calls;

/** One line after another. */
type Text<Of extends AnyCall> = (
  answer: Given<Of['gives']>,
  around: Of extends InProject ? Around : undefined,
  takes: Taken<Of>,
) => readonly string[] | Promise<readonly string[]>;

/** Those without a text are no commands. */
export const says: { readonly [Name in keyof All]: Text<All[Name]> | null } = {
  projects: null, // a command only knows the one around it
  open: null, // `glopper open` also opens the page
  init: ({ name }) => [
    `Initialized project ${name}. Project files are in glopper/, and AGENTS.md points agents to Glopper`,
  ],
  people: null, // `glopper you --as` says who there is
  faces: null, // only the page can show a picture
  you: youText,
  settings: ({ theme }) => [`Theme: ${theme}`],
  emoji: null, // only the page has them at hand
  installed: null, // `glopper extensions` and `glopper libraries` say all of this
  updates: null,
  libraries: null,
  library: null, // `glopper add-library` reads it too
  addLibrary: null,
  removeLibrary: null,
  installListed: null, // a command can install from anywhere
  updateExtension: null,
  addExtension: null,
  leaveExtension: null,
  uninstallExtension: null,
  project: projectText,
  tools: toolsText,
  validation: validationText,
  find: findText,
  choices: choicesText,
  show: showText,
  file: fileText,
  add: describedText,
  set: describedText,
  move: moveText,
  resume: recordText,
  assign: assignText,
  archiveUser: archivedText,
  restoreUser: recordText,
  fork: secondText,
  newId: secondText,
  addPart: addPartText,
  setPart: setPartText,
  removePart: removePartText,
  plan: planText,
  unplan: unplanText,
  live: liveText,
  handIn: handInText,
  result: resultText,
  review: reviewText,
  comment: commentText,
  reply: commentText,
  resolve: commentText,
  reopen: commentText,
  editComment: commentText,
  deleteComment: (answer, around) => commentText(answer, around, {}),
  answer: (answer, around, { text }) => commentText(answer, around, text === undefined ? {} : { text }),
  deleteAnswer: (answer, around) => commentText(answer, around, {}),
  closeQuestion: (answer, around) => commentText(answer, around, {}),
  react: (answer, around) => commentText(answer, around, {}),
  deleteReaction: (answer, around) => commentText(answer, around, {}),
  drafts: null, // only the page has a place to write them
  keepDraft: null,
  watch: null, // the page needs it, and a command is over once it has answered
};
