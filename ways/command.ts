/** The way in for a terminal, such as `glop find lantern --status "In review"`. It is made from the list of calls and decides nothing. */
import { hereWith, needed, projectFrom } from '#backend/calls/around.ts';
import { refusalIn } from '#backend/calls/refusal.ts';
import { helpFor, helpForAll } from './command/help.ts';
import { Mistyped } from './command/mistyped.ts';
import { answered } from './answered.ts';
import { callNamed, commands } from './named.ts';
import { asked, type Terminal } from './command/asked.ts';

type Installed = Parameters<typeof hereWith>[1];

const HELP = new Set(['help', '--help', '-h']);

async function answerFor(argv: readonly string[], terminal: Terminal, installed: Installed): Promise<string> {
  const [first = 'help', ...rest] = argv;
  if (HELP.has(first)) return rest[0] === undefined ? helpForAll(commands) : helpFor(...callNamed(rest[0]));
  const [name, call] = callNamed(first);
  if (rest.some((one) => one !== 'help' && HELP.has(one))) return helpFor(name, call);
  const { folder, isJson, takes } = asked(name, call, rest, terminal);
  const around = call.begins ? (folder ?? terminal.folder) : projectFrom(terminal.folder, folder);
  const project = 'project' in call.takes.shape ? needed(around) : undefined;
  const here = hereWith(around, installed, terminal.home);
  try {
    return await answered(here, name, { project, takes: takes(project), isJson });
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
