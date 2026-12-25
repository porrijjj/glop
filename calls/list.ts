/** The one list of what glop can do. Every way in is made from it and adds nothing. */
import { choices } from './choices.ts';
import { comment, reopen, reply, resolve } from './comments.ts';
import { file } from './file.ts';
import { find } from './find.ts';
import { project, you } from './project.ts';
import { projects } from './projects.ts';
import { add, assign, move, resume, set } from './records.ts';
import { show } from './show.ts';
import { handIn, live, result, review } from './steps.ts';
import { watch } from './watch.ts';

export const calls = {
  projects,
  project,
  you,
  find,
  choices,
  show,
  file,
  add,
  set,
  move,
  resume,
  assign,
  live,
  handIn,
  result,
  review,
  comment,
  reply,
  resolve,
  reopen,
  watch,
};
