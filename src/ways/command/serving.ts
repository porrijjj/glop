/** The commands that open the dashboard of a project and serve it. */
import { z } from 'zod';
import { call, inProject } from '#calls/call.ts';
import { keepServing } from '#ways/keep-serving.ts';
import { addressFor } from '#ways/open.ts';
import { builtPage } from '#ways/page.ts';
import type { Own } from './own.ts';

const open = call({
  kind: 'ask',
  help: "Open this project's dashboard in your browser",
  takes: z.strictObject({
    ...inProject,
    address: z.boolean().optional().describe('Print the one-time URL instead of opening a browser'),
  }),
  gives: z.null(),
});
const serve = call({
  kind: 'ask',
  help: 'Serve the dashboard until inactive for 10 minutes. Started automatically by glopper open',
  takes: z.strictObject({}),
  gives: z.null(),
});

export const serving: Readonly<Record<string, Own>> = {
  open: {
    call: open,
    does: async ({ terminal: { home, programs }, project = '', takes }) => {
      const address = await addressFor(home, { folder: project }, programs.start);
      if ('address' in takes && takes.address === true) return address;
      return (await programs.browse(address)) ? 'Opened the dashboard in your browser' : `Open ${address}`;
    },
  },
  serve: {
    call: serve,
    does: async ({ terminal: { home, programs }, finds }) => {
      const glopper = await keepServing({ home, finds, page: builtPage(programs.page) });
      if (!glopper) return 'Glopper is already serving the dashboard';
      await glopper.over;
      return 'Stopped serving the dashboard after inactivity';
    },
  },
};
