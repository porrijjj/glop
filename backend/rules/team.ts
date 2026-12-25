import { crc32 } from 'node:zlib';
import schema from '#schema/team.schema.json' with { type: 'json' };
import type { Formats } from './formats.ts';
import { duplicates } from './lists.ts';

export type User = Formats['team']['team'][number];

const COLORS = schema.properties.team.items.properties.color.enum;

/** A name as it is compared, so one written in two ways is never two people. One without a letter or digit is only itself. */
const plain = (name: string) =>
  name
    .replaceAll(/[^\p{L}\p{N}]/gu, '')
    .toUpperCase()
    .toLowerCase() || name.trim();

/** The user of the team this names, by ID or by name. */
export const userNamed = (team: readonly User[], by: string): User | undefined =>
  team.find((user) => plain(user.id) === plain(by)) ?? team.find((user) => plain(user.name) === plain(by));

/** Whether two files that say who did something mean the same person or agent. */
export const isSame = (team: readonly User[], one: string, other: string): boolean => {
  const [first, second] = [one, other].map((by) => plain(userNamed(team, by)?.id ?? by));
  return first === second;
};

export const teamProblems = ({ team }: Formats['team']): string[] => [
  ...duplicates(team, 'user'),
  ...duplicates(
    team.map((user) => ({ id: plain(user.name) })),
    'name in team.json',
  ),
];

/** The first letters of the first two words, or the first two of a single word. A letter keeps the marks written on it. */
function lettersOf(name: string): string {
  const letters = (name.normalize('NFC').match(/(?:[\p{L}\p{N}]\p{M}*)+/gu) ?? []).map(
    (word) => word.match(/[\p{L}\p{N}]\p{M}*/gu) ?? [],
  );
  const [first = Array.from(name.trim()), second] = letters;
  return (second ? [first[0], second[0]] : first.slice(0, 2)).map(capital).join('');
}

/** Some letters have no capital of their own, such as ß, and stay as they are. */
function capital(letter = ''): string {
  const upper = letter.toUpperCase();
  return Array.from(upper).length === Array.from(letter).length ? upper : letter;
}

/** The picture of a user. Without a color of their own they always get the same one. */
export const faceOf = ({ id, name, color }: User): { letters: string; color: string | undefined } => ({
  letters: lettersOf(name),
  color: color ?? COLORS[crc32(id) % COLORS.length],
});
