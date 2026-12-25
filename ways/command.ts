/** The way in for a terminal, such as `glop find lantern --status "In review"`. It is made from the list of calls and decides nothing. */
import { hereAround } from '#backend/calls/around.ts';
import type { Here } from '#backend/calls/here.ts';
import { does } from '#backend/calls/list.ts';
import { refusalIn } from '#backend/calls/refusal.ts';
import { calls } from '#calls/list.ts';
import { helpFor, helpForAll } from './command/help.ts';
import { Mistyped } from './command/mistyped.ts';
import { asked, type Terminal } from './command/asked.ts';
import type { Around } from './says/around.ts';
import { says } from './says/list.ts';

type Name = keyof typeof calls;
type Installed = Parameters<typeof hereAround>[2];

const HELP = new Set(['help', '--help', '-h']);

const isCommand = (name: string): name is Name =>
  name in calls && Object.entries(says).some(([one, text]) => one === name && text !== null);
const commands = Object.fromEntries(Object.entries(calls).filter(([name]) => isCommand(name)));

function callNamed(name: string) {
  if (isCommand(name)) return [name, calls[name]] as const;
  throw new Mistyped(`There is no command ${name}. See glop help`);
}

/** Does it, and gives the answer with what is needed to say it. */
async function answered(here: Here, name: Name, project: string, takes: object) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `does` has the same type as the call with this name
  const one = does[name] as (here: Here, takes: unknown) => Promise<object>;
  const answer = await one(here, takes);
  if ('ignored' in answer && Array.isArray(answer.ignored)) throw new Mistyped(answer.ignored.join('\n'));
  const around: Around = {
    project: await does.project(here, calls.project.takes.parse({ project })),
    find: (list) => does.find(here, calls.find.takes.parse({ project, ...list })),
  };
  return { answer, around };
}

async function answerFor(argv: readonly string[], terminal: Terminal, installed: Installed): Promise<string> {
  const [first = 'help', ...rest] = argv;
  if (HELP.has(first)) return rest[0] === undefined ? helpForAll(commands) : helpFor(...callNamed(rest[0]));
  const [name, call] = callNamed(first);
  if (rest.some((one) => one !== 'help' && HELP.has(one))) return helpFor(name, call);
  const { folder, isJson, takes } = asked(name, call, rest, terminal);
  const { here, project } = hereAround(terminal.folder, folder, installed, terminal.home);
  try {
    const checked = takes(project);
    const { answer, around } = await answered(here, name, project, checked);
    if (isJson) return JSON.stringify(answer, undefined, 2);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same for `says`
    const text = says[name] as (answer: object, around: Around, takes: object) => Promise<readonly string[]>;
    return (await text(answer, around, checked)).join('\n');
  } finally {
    here.close();
  }
}

/** What to say, and whether it went well. */
export async function command(argv: readonly string[], terminal: Terminal, installed: Installed) {
  try {
    return { isFine: true, text: await answerFor(argv, terminal, installed) };
  } catch (error) {
    const why = error instanceof Mistyped ? error.message : refusalIn(error);
    if (why === undefined) throw error;
    return { isFine: false, text: why };
  }
}
