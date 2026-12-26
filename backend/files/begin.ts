/** Makes a project out of a folder. */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { projectAround } from './around.ts';
import { Change } from './change.ts';
import { atOnce } from './flushed.ts';
import * as formats from './formats.ts';
import { locked } from './lock.ts';
import * as places from './places.ts';
import { OLDEST } from './version.ts';
import { inWords, NotSaved, settle, writeAll } from './write.ts';

/** Where agents look first, whoever made them. */
const AGENTS = 'AGENTS.md';
const LINE = `This project uses glop for its tasks and assets, so start with \`glop guide\`. If \`glop\` is missing, https://github.com/porrijjj/glop says how to get it. Then run \`glop install\`.`;

/** What a task goes through. A project can change these like any other of its lists. */
const STATUSES: formats.Statuses['statuses'] = [
  { id: 'to-do', name: 'To do', category: 'to-do' },
  { id: 'in-progress', name: 'In progress', category: 'in-progress' },
  { id: 'in-review', name: 'In review', category: 'in-progress', hollow: true },
  { id: 'done', name: 'Done', category: 'done' },
  { id: 'canceled', name: 'Canceled', category: 'canceled' },
];

/** Why this folder can't become one. */
function whyNoProject(folder: string): string | undefined {
  if (statSync(folder, { throwIfNoEntry: false })?.isDirectory() !== true) return `There is no folder ${folder}`;
  const around = projectAround(folder);
  if (around !== undefined) return `There is a project in ${around} already`;
  const home = join(folder, places.HOME);
  return existsSync(home) && readdirSync(home).length > 0
    ? `There is something else in the folder ${places.HOME} here, which is where glop saves everything. Give it another name first`
    : undefined;
}

/** Without a name it is called like its folder. Nothing that is there is changed, except that AGENTS.md gets one more line. */
export function begin(folder: string, name = basename(resolve(folder))): void {
  const refuse = () => {
    const why = whyNoProject(folder);
    if (why !== undefined) throw new NotSaved(why);
  };
  refuse(); // before anything is written for the lock
  inWords(folder, () =>
    locked(folder, () => {
      settle(folder);
      refuse();
      const all = new Change(folder);
      all.add(formats.project, places.PROJECT, { glop: OLDEST, name, extensions: [] });
      all.add(formats.statuses, places.STATUSES, { statuses: STATUSES });
      all.add(formats.properties, places.PROPERTIES, { properties: [] });
      all.add(formats.pages, places.PAGES, { pages: [] });
      all.keep(places.HOME, 'the project');
      all.addLine(AGENTS, LINE);
      atOnce(writeAll(folder, all.copies, all.writes));
    }),
  );
}
