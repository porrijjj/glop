/** What the command says about itself. All of it comes from the list of calls. */
import type { AnyCall } from '#calls/call.ts';
import { commandFor, nameOf, type Option, optionsOf, wordFor } from './options.ts';

const GENERAL = `NAME is an ID, a name, or enough of either to match one record. Put quotes around spaces.
Write none to take a value away, and - for a text from the standard input.

  --project FOLDER  Another project than the one around this folder
  --json            All of the answer as data
  --help            Explain a command
  --version         Say which version of glop this is, without a command

An agent sets GLOP_BY to its name, and GLOP_INFO to what else is known, as in "ai=NAME, effort=NAME".`;

/** So that what stands beside them starts at one line. */
function columns(rows: readonly (readonly [string, string])[]): string[] {
  const width = Math.max(...rows.map(([first]) => first.length));
  return rows.map(([first, second]) => `  ${first.padEnd(width)}  ${second}`);
}

function usageOf(name: string, call: AnyCall): string {
  const { words, takesRest } = optionsOf(call);
  const all = words.map((word) => {
    const text = `${wordFor(word.field)}${takesRest && word === words.at(-1) ? ' ...' : ''}`;
    return word.isNeeded ? text : `[${text}]`;
  });
  return [commandFor(name), ...all].join(' ');
}

const helpOf = ({ help, isMany, oneOf, isNeeded }: Option) =>
  [
    help,
    ...(oneOf ? [`One of ${oneOf.join(', ')}`] : []),
    ...(isMany ? ['Can be repeated'] : []),
    ...(isNeeded ? ['Needed'] : []),
  ].join('. ');

/** What to type after its name. */
function valueOf({ pairs, under }: Option): string {
  if (!pairs) return 'VALUE';
  return `${under?.isPath === true ? 'FILE' : 'NAME'}=${pairs.isJson ? 'JSON' : 'VALUE'}`;
}

function lineOf(option: Option): [string, string] {
  const name = nameOf(option.field);
  if (option.isFlag) return [name, helpOf(option)];
  return [`${name} ${valueOf(option)}`, helpOf(option)];
}

export function helpFor(name: string, call: AnyCall): string {
  const { words, named, others } = optionsOf(call);
  const rows = [
    ...words.map((word): [string, string] => [wordFor(word.field), helpOf({ ...word, isNeeded: false })]),
    ...(others ? [['--PROPERTY VALUE', others.help] as const] : []),
    ...named.filter((option) => option !== others).map(lineOf),
  ];
  return [`glop ${usageOf(name, call)}`, `${call.help}.`, '', ...columns(rows)].join('\n');
}

export const helpForAll = (calls: Readonly<Record<string, AnyCall>>): string =>
  ['glop finds and updates the tasks, epics and assets of a project.']
    .concat('', columns(Object.entries(calls).map(([name, call]) => [usageOf(name, call), call.help])), '', GENERAL)
    .join('\n');
