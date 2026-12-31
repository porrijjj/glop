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
/** Follows wherever an agent is told to run `glopper guide`, or it misses its own instructions and guides. */
export const WITH_NAME = 'If you were given a role or name (such as Reviewer), add `--by NAME`.';
const LINE = `This project uses Glopper for its tasks and assets, so start with \`glopper guide\`. ${WITH_NAME} If \`glopper\` is missing, https://github.com/porrijjj/glopper says how to get it. Then run \`glopper install\`.`;

/** What a task goes through. A project can change these like any other of its lists. */
const STATUSES: formats.Statuses['statuses'] = [
  { id: 'to-do', name: 'To do', category: 'to-do' },
  { id: 'in-progress', name: 'In progress', category: 'in-progress' },
  { id: 'in-review', name: 'In review', category: 'in-progress', hollow: true },
  { id: 'done', name: 'Done', category: 'done' },
  { id: 'canceled', name: 'Canceled', category: 'canceled' },
];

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
      one.add(formats.project, places.PROJECT, { edition: EDITION, name, extensions: [] });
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
