import { crc32 } from 'node:zlib';
import schema from './schema/team.schema.json' with { type: 'json' };
import type { Formats } from './formats.ts';
import { duplicates } from './lists.ts';

type Named = Formats['team']['team'][number];
/** `about` is left out while nobody has said what they do. */
export type User = Omit<Named, 'about'> & Partial<Pick<Named, 'about'>>;

const COLORS = schema.properties.team.items.properties.color.enum;

/** A letter without its case. Through its capital ẞ and ß are the same, and ı without a dot stays another letter than i. */
const folded = (letter: string) => (letter === 'ı' ? letter : letter.toLowerCase().toUpperCase().toLowerCase());

/** A name as it is compared: its letters, with the marks written on them, and digits. One without any is only itself. */
function plain(name: string): string {
  const letters = name.normalize('NFC').replaceAll(/[^\p{L}\p{M}\p{N}]/gu, '');
  return /[\p{L}\p{N}]/u.test(letters) ? Array.from(letters, folded).join('') : name.trim();
}

/** Every user this can stand for: the one with this ID, or else those whose ID or name is spelled like it. */
function usersNamed(team: readonly User[], by: string): readonly User[] {
  const own = team.filter(({ id }) => id === by);
  return own.length > 0 ? own : team.filter(({ id, name }) => [id, name].some((one) => plain(one) === plain(by)));
}

/** What is wrong with a name that could be several users. Then it is none of them. */
export function unclear(team: readonly User[], by: string): string[] {
  const all = usersNamed(team, by);
  return all.length > 1 ? [`${by} is ambiguous (${all.map(({ id }) => id).join(' or ')}). Specify one by ID`] : [];
}

/** The user of the team this names, or nobody. */
export function userNamed(team: readonly User[], by: string): User | undefined {
  const all = usersNamed(team, by);
  return all.length === 1 ? all[0] : undefined;
}

/** Whether this is the name of somebody, however it is written. */
export const isCalled = ({ name }: Pick<User, 'name'>, by: string): boolean => plain(name) === plain(by);

/** The other user of the team who is called the same. */
export const namesake = (team: readonly User[], { id, name }: Pick<User, 'id' | 'name'>): User | undefined =>
  team.find((one) => one.id !== id && isCalled(one, name));

/** Whether two names are the same person or agent. A user is only the same with the same ID, and anyone else by spelling. */
export function isSame(team: readonly User[], one: string, other: string): boolean {
  const [first, second] = [userNamed(team, one), userNamed(team, other)];
  return first || second ? first?.id === second?.id : plain(one) === plain(other);
}

export const teamProblems = ({ team }: Formats['team']): string[] => [
  ...duplicates(team, 'user'),
  ...duplicates(
    team.map((user) => ({ id: plain(user.name) })),
    'name in glopper/team',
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
export const faceOf = ({
  id,
  name,
  color,
}: Pick<User, 'id' | 'name' | 'color'>): { letters: string; color: string | undefined } => ({
  letters: lettersOf(name),
  color: color ?? COLORS[crc32(id) % COLORS.length],
});
