import type { calls } from '#calls/list.ts';
import type { Taken } from '#calls/call.ts';
import type { Around, Found } from './around.ts';
import { eventLines } from './event.ts';
import { lacking } from './project.ts';
import { rowLine, standing } from './row.ts';
import { dayOf, inside, Words } from './words.ts';

type Group = Found['groups'][number];
type Line = Found['lines'][number];

const hasDays = (words: Words, { property }: NonNullable<Group['value']>) =>
  words.property(property)?.kind === 'date-time';

/** What stands above some lines, with how many there are. Nothing when one heading holds all of them. */
function headingOf({ value, row, count }: Group, words: Words): string | undefined {
  if (!value) return undefined;
  if (row) return `${row.id} ${row.name} (${standing(row, words)}): ${count}`;
  const name = hasDays(words, value) ? dayOf(String(value.choice)) : words.choice(value.property, value.choice);
  return `${name}: ${count}`;
}

/** How to see the lines of a heading that aren't here. */
function restOf({ key, lines }: Group, shown: readonly Line[], isOnly: boolean): string[] {
  const next = (shown.at(-1)?.at ?? -1) + 1;
  const more = lines - next;
  if (more <= 0) return [];
  return [`${more} more: ${isOnly ? '' : `--under ${key} `}--from ${next}`];
}

/** All lines under their headings. In a section of a record, which is its `tab`, no line has to name that record. */
export function listLines({ groups, lines, names }: Found, { project }: Around, tab = ''): string[] {
  const words = new Words(project, names);
  const under = Map.groupBy(lines, (line) => line.under);
  return groups.flatMap((group) => {
    if (group.count === 0) return [];
    const heading = headingOf(group, words);
    const own = under.get(group.key) ?? [];
    const all = own.flatMap((line) =>
      'row' in line
        ? inside(rowLine(line.row, words), line.depth)
        : eventLines(line.event, words, tab.startsWith(`${line.event.record}/`)),
    );
    const depth = group.depth + (heading === undefined ? 0 : 1);
    const rest = [...all, ...restOf(group, own, groups.length === 1)].flatMap((line) => inside(line, depth));
    return [...(heading === undefined ? [] : inside(heading, group.depth)), ...rest];
  });
}

/** For an agent that got the work of somebody else, since it hasn't said who it is. */
const whoseText = ({ names }: Found, { project: { you }, isUnnamed }: Around): string[] =>
  isUnnamed && you && 'me' in names
    ? [`Notice: me is ${you.name}. Set GLOPPER_BY to your name to filter as another user`]
    : [];

export function findText(found: Found, around: Around, { tab }: Taken<typeof calls.find>): string[] {
  const lines = listLines(found, around, tab);
  return [...lacking(around.project), ...whoseText(found, around), ...(lines.length > 0 ? lines : ['Nothing found.'])];
}
