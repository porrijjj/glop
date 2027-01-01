/** What makes each change. */
import type { Does } from '#backend/calls/does.ts';
import { ofStaged } from './staged.ts';
import { ofComputer } from './computer.ts';
import { ofComments } from './of-comments.ts';
import { ofRecords } from './of-records.ts';
import { ofSteps } from './steps.ts';
import { ofUsers } from './users.ts';

export const changes: Does<'change'> = {
  ...ofComputer,
  ...ofRecords,
  ...ofUsers,
  ...ofStaged,
  ...ofSteps,
  ...ofComments,
};
