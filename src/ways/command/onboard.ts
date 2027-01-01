import { z } from 'zod';
import { onboard as textFor } from '#backend/calls/installed.ts';
import { call } from '#calls/call.ts';
import type { Own } from './own.ts';

export const onboard: Own = {
  call: call({
    kind: 'ask',
    help: 'Learn what Glopper is, who is on the team, and what extensions add. Start here',
    takes: z.strictObject({}),
    gives: z.null(),
  }),
  does: ({ terminal: { home, own, onboarding: folder }, around }) => textFor(home, { folder, own }, around),
};
