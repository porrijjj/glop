import type { Given } from '#calls/call.ts';
import type { calls } from '#calls/list.ts';
import type { Around } from './around.ts';
import { commentLines } from './comment.ts';
import { dayOf, GONE, inside, momentOf, percent, Words } from './words.ts';

type Shown = Given<(typeof calls.file)['gives']>;
type File = Shown['file'];
type Fact = File['info']['facts'][number];
type Origin = File['info']['sources'][number];

const KILO = 1000;
const UNITS = ['bytes', 'KB', 'MB', 'GB'];

function sizeOf(bytes: number): string {
  const step = bytes < KILO ? 0 : Math.min(Math.floor(Math.log10(bytes) / 3), UNITS.length - 1);
  return `${Number((bytes / KILO ** step).toFixed(1))} ${UNITS[step]}`;
}

/** Any other kind is shown as it is. */
const SAID: Partial<Record<Fact['kind'], (value: string, words: Words) => string>> = {
  bytes: (value) => sizeOf(Number(value)),
  user: (value, words) => words.record(value),
  date: dayOf,
  'date-time': momentOf,
  share: (value) => percent(Number(value)),
};

function factLine({ name, kind, value }: Fact, words: Words): string {
  const text = String(value);
  return `${name}: ${SAID[kind]?.(text, words) ?? text}`;
}

const originLine =
  (what: string) =>
  ({ name, link, file, state, author, version, note, license }: Origin): string => {
    const more = [
      version,
      author === undefined ? author : `by ${author}`,
      link ?? file,
      license && `license ${license.name}${license.missing === true ? ', whose saved copy is missing' : ''}`,
      note,
    ];
    return `${what}: ${[name, ...more].filter((one) => one !== undefined).join(', ')}${state ? GONE[state] : ''}`;
  };

export function fileText({ file, of, comments, alike, names }: Shown, { project }: Around): string[] {
  const words = new Words(project, names);
  const { path, full = path, name, state, info } = file;
  const { note, facts, sources, tools, unrecorded = [] } = info;
  return [
    `${full}${name === path ? '' : ` (${name})`}${state === undefined ? '' : `, ${state}`}`,
    ...(state === 'not downloaded' ? ['Run git lfs pull to download it'] : []),
    ...(of ? [`In ${of.step} of ${of.record} ${words.record(of.record)}`] : []),
    ...facts.map((fact) => factLine(fact, words)),
    ...sources.map(originLine('Source')),
    ...tools.map(originLine('Tool')),
    ...unrecorded.map((what) => `No ${what} recorded`),
    ...(note === undefined ? [] : [note]),
    ...(comments.length > 0 ? ['Comments'] : []),
    ...comments.flatMap((one) => commentLines(one, words)).flatMap((line) => inside(line)),
    ...alike.map((other) => `Same file in ${other.record} ${words.record(other.record)}: ${other.file.path}`),
  ];
}
