/** Makes a project out of a folder. */
import { basename, resolve } from 'node:path';
import { WORK } from './first-page.ts';
import * as formats from './formats.ts';
import { EDITION } from './edition.ts';
import type { Line } from './turn.ts';
import * as places from './places.ts';
import { whyNoProject } from './why-no-project.ts';
import { type Stored, workedOut } from './worked-out.ts';
import { NotSaved, worded } from './write.ts';

/** Where agents look first, whoever made them. */
const AGENTS = 'AGENTS.md';
/** Without its name an agent would miss its own instructions and guides. */
export const START =
  'If you were given a role or name (such as Reviewer), run `glopper guide --by NAME`. Otherwise run `glopper onboard`.';
const LINE = `This project uses Glopper for its work. ${START} If \`glopper\` is missing, https://github.com/porrijjj/glopper says how to get it.`;

/** What work goes through that somebody moves by hand. A project can change these like any other of its lists. */
const STATUSES: formats.Statuses['statuses'] = [
  { id: 'to-do', name: 'To do', category: 'to-do' },
  { id: 'in-progress', name: 'In progress', category: 'in-progress' },
  { id: 'in-review', name: 'In review', category: 'in-progress', hollow: true },
  { id: 'done', name: 'Done', category: 'done' },
  { id: 'canceled', name: 'Canceled', category: 'canceled' },
];

/** The types of work that it begins with. It can leave these out, or choose others. */
const BROUGHT: formats.Project['extensions'] = [{ id: 'tasks', version: '0.0.0' }];

function refuse(folder: string): void {
  const why = whyNoProject(folder);
  if (why !== undefined) throw new NotSaved(why);
}

async function beginning(stored: Stored, name: string, line: Line): Promise<void> {
  const folder = stored.root;
  refuse(folder); // before anything is written to take a turn
  const turn = await line.take();
  try {
    await turn.settle();
    refuse(folder);
    const { all, copies } = await workedOut(stored, (one) => {
      one.add(formats.project, places.PROJECT, { edition: EDITION, name, extensions: BROUGHT });
      one.add(formats.statuses, places.STATUSES, { statuses: STATUSES });
      one.add(formats.properties, places.PROPERTIES, { properties: [] });
      one.add(formats.pages, places.PAGES, { pages: [WORK] });
      one.keep(places.HOME, 'the project');
      one.addLine(AGENTS, LINE);
    });
    await turn.save(copies, all.writes);
  } finally {
    await turn.letGo(true);
  }
}

/**
 * Without a name it is called like its folder. Nothing that is there is changed, except that AGENTS.md gets one more line.
 * Everything else goes on meanwhile. While somebody else does the same it is refused as busy, as in
 * `change`. What a program left halfway has to be undone before, or that counts as a project.
 */
export const begin = (stored: Stored, line: Line, name = basename(resolve(stored.root))): Promise<void> =>
  beginning(stored, name, line).catch((error: unknown) => {
    throw worded(stored.root, error);
  });
