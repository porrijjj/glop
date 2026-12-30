/** An agent on the team works by guides, so it needs at least one. One that this computer doesn't have counts too, since that has a problem of its own. */
import type { Sentence } from './sentence.ts';
import type { User } from './team.ts';

/** The property of a user that names the guides they work by. */
const GUIDES = 'guides';
const LISTS = 'glopper choices guides lists them';

export const guidesOf = ({ properties }: Pick<User, 'properties'>): string[] =>
  [properties?.[GUIDES] ?? []].flat().map(String);

export const lacksGuide = (user: Pick<User, 'type' | 'properties' | 'archived'>): boolean =>
  user.type === 'agent' && !user.archived && guidesOf(user).length === 0;

/**
 * Why nobody can add an agent without one. Only a command adds and changes users. `areThere` says whether the project has any
 * to give, and `whyUnknown` why nobody can tell which ones it brings.
 */
export function whyNotWithout(name: string, areThere: boolean, whyUnknown: string | undefined): string {
  if (areThere) return `Specify --guides for ${name}. Every agent needs at least one guide (${LISTS})`;
  return whyUnknown === undefined
    ? `${name} needs at least one guide, but this project has none yet. Write one and list it in glopper/guides.json (see glopper guide extending), or install an extension that has guides`
    : `${name} needs at least one guide, but ${whyUnknown}`;
}

/** Why nobody can take away the last one. */
export const whyNotLast = (name: string): string =>
  `${name} needs at least one guide. Name another with --guides instead (${LISTS})`;

/** What is wrong with a user who has none. It never stops their work. */
export const guideProblem = (user: User): Sentence[] =>
  lacksGuide(user)
    ? [
        {
          page: `${user.name} has no guide. Every agent needs at least one. Ask an agent to give ${user.name} a guide`,
          typed: `${user.name} has no guide. Every agent needs at least one: glopper set ${user.id} --guides GUIDE (${LISTS})`,
        },
      ]
    : [];

/** The same about the whole team, in one sentence. */
export function guideNotice(users: readonly User[]): Sentence[] {
  const names = users.filter(lacksGuide).map(({ name }) => name);
  const who = `Agents without a guide: ${names.join(', ')}.`;
  return names.length === 0
    ? []
    : [
        {
          page: `${who} Every agent needs at least one`,
          typed: `${who} Give each at least one with glopper set NAME --guides GUIDE (${LISTS})`,
        },
      ];
}
