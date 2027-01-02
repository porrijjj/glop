/** What a command says for each answer. TypeScript refuses a call without one. */
import type { AnyCall, Given, InProject, Taken } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import {
  addedText,
  archivedText,
  commentText,
  saidText,
  describedText,
  forkText,
  recordText,
  secondText,
  settledText,
} from './changed.ts';
import { fileText } from './file.ts';
import { findText } from './find.ts';
import { addPartText, planText, removePartText, setPartText, unplanText } from './parts.ts';
import { choicesText, projectText, toolsText, validationText, youText } from './project.ts';
import { showText } from './show.ts';
import { assignText, attachText, detachText, moveText, resultText } from './step.ts';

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
  programs: null, // only the app starts any
  askAgain: null,
  forget: null, // a command only knows the one around it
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
  add: addedText,
  set: describedText,
  move: moveText,
  resume: recordText,
  assign: assignText,
  archiveUser: archivedText,
  restoreUser: recordText,
  fork: forkText,
  newId: secondText,
  addPart: addPartText,
  setPart: setPartText,
  removePart: removePartText,
  plan: planText,
  unplan: unplanText,
  attach: attachText,
  detach: detachText,
  result: resultText,
  comment: saidText,
  reply: saidText,
  resolve: settledText,
  reopen: settledText,
  editComment: commentText,
  deleteComment: (answer, around) => settledText(answer, around),
  answer: settledText,
  deleteAnswer: (answer, around) => settledText(answer, around),
  closeQuestion: (answer, around) => settledText(answer, around),
  react: (answer, around) => settledText(answer, around),
  deleteReaction: (answer, around) => settledText(answer, around),
  drafts: null, // only the page has a place to write them
  keepDraft: null,
  notifications: null, // what a command does takes as long as the command
  play: null, // only the page can show it
  watch: null, // the page needs it, and a command is over once it has answered
};
