/** The one list of what Glopper can do. Every way in is made from it and adds nothing. */
import { choices } from './choices.ts';
import {
  answer,
  closeQuestion,
  comment,
  deleteAnswer,
  deleteComment,
  deleteReaction,
  drafts,
  editComment,
  keepDraft,
  react,
  reopen,
  reply,
  resolve,
} from './comments.ts';
import { ofComputer } from './computer.ts';
import { file, play } from './file.ts';
import { find } from './find.ts';
import { addPart, plan, removePart, setPart, unplan } from './parts.ts';
import { project, tools, validation } from './project.ts';
import { add, archiveUser, assign, fork, move, newId, restoreUser, resume, set } from './records.ts';
import { show } from './show.ts';
import { attach, detach, result } from './steps.ts';

export const calls = {
  ...ofComputer,
  project,
  tools,
  validation,
  find,
  choices,
  show,
  file,
  add,
  set,
  move,
  resume,
  assign,
  archiveUser,
  restoreUser,
  fork,
  newId,
  addPart,
  setPart,
  removePart,
  plan,
  unplan,
  attach,
  detach,
  result,
  comment,
  reply,
  resolve,
  reopen,
  editComment,
  deleteComment,
  answer,
  deleteAnswer,
  closeQuestion,
  react,
  deleteReaction,
  drafts,
  keepDraft,
  play,
};
