/** What the command says about itself. All of it comes from the list of calls. */
import { START } from '#backend/calls/at-home.ts';
import { ownProperties } from '#backend/calls/own-properties.ts';
import type { AnyCall } from '#calls/call.ts';
import { commandFor, nameOf, type Option, optionsOf, wordFor } from './options.ts';

const CLEARS = 'Use none to clear a value';
const GENERAL = `NAME is an ID, a name, or enough of either to match one record. Put quotes around spaces.
${CLEARS}, and - to read text from standard input.

  --project FOLDER  Use a different project instead of the current folder
  --json            Output the full response as JSON
  --help            Show help for a command
  --version         Print the Glopper version

Agents set GLOPPER_BY to their name and GLOPPER_INFO to additional event details, such as "agent-model=NAME, agent-effort=NAME".`;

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

const helpOf = ({ help, isMany, oneOf, isNeeded, pairs }: Option) =>
  [
    help,
    ...(pairs?.isJson === true ? ['Can also be a JSON file path, such as info.json'] : []),
    ...(oneOf ? [`One of ${oneOf.join(', ')}`] : []),
    ...(isMany ? ['Can be repeated'] : []),
    ...(isNeeded ? ['Required'] : []),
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

const isClearable = ({ pairs, isNothing, isAll }: Option) => pairs?.isNothing ?? (isNothing || isAll);

export function helpFor(name: string, call: AnyCall): string {
  const { words, named, others } = optionsOf(call);
  const rows = [
    ...words.map((word): [string, string] => [wordFor(word.field), helpOf({ ...word, isNeeded: false })]),
    ...(others ? [['--PROPERTY VALUE', others.help] as const] : []),
    ...(others?.field === 'properties' ? ownProperties.map(({ id, help }) => [`--${id} VALUE`, help] as const) : []),
    ...named.filter((option) => option !== others).map(lineOf),
  ];
  const more = [...words, ...named].some(isClearable) ? ['', CLEARS] : [];
  return [`glopper ${usageOf(name, call)}`, `${call.help}.`, '', ...columns(rows), ...more].join('\n');
}

export const helpForAll = (calls: Readonly<Record<string, AnyCall>>): string =>
  [START, '', 'Glopper manages the work of a project: epics, tasks, assets, and what its extensions add.']
    .concat('', columns(Object.entries(calls).map(([name, call]) => [usageOf(name, call), call.help])), '', GENERAL)
    .join('\n');
