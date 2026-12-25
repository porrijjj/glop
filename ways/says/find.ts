import type { calls } from '#calls/list.ts';
import type { Taken } from '#calls/call.ts';
import type { Around, Found } from './around.ts';
import { eventLines } from './event.ts';
import { wrongExtensions } from './project.ts';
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

/** All lines under their headings. `owner` is the record that all of it is about, if it is one. */
export function listLines({ groups, lines, names }: Found, { project }: Around, owner?: string): string[] {
  const words = new Words(project, names);
  const under = Map.groupBy(lines, (line) => line.under);
  return groups.flatMap((group) => {
    if (group.count === 0) return [];
    const heading = headingOf(group, words);
    const own = under.get(group.key) ?? [];
    const all = own.flatMap((line) =>
      'row' in line
        ? inside(rowLine(line.row, words), line.depth)
        : eventLines(line.event, words, line.event.record === owner),
    );
    const depth = group.depth + (heading === undefined ? 0 : 1);
    const rest = [...all, ...restOf(group, own, groups.length === 1)].flatMap((line) => inside(line, depth));
    return [...(heading === undefined ? [] : inside(heading, group.depth)), ...rest];
  });
}

export function findText(found: Found, around: Around, { tab }: Taken<typeof calls.find>): string[] {
  const lines = listLines(found, around, tab?.slice(0, tab.lastIndexOf('/')));
  return [...wrongExtensions(around.project), ...(lines.length > 0 ? lines : ['Nothing found.'])];
}
