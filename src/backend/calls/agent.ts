/** Whom somebody works as in a project, and what an agent on the team should follow there. */
import type { Now } from '#backend/cache/now.ts';
import { whyOtherIn } from '#backend/files/in-any.ts';
import type { Problem } from '#backend/files/problems.ts';
import { teamIn } from '#backend/files/team.ts';
import { triedYou } from '#backend/files/you.ts';
import { agentNamed, isCalled, unclear, type User, userNamed } from '#backend/rules/team.ts';
import { lostUsers, whyLost } from './changes/unread-team.ts';
import { shownUser, shownYou } from './people.ts';

/** The property of a user that names the guides they work by. */
const GUIDES = 'guides';

interface Team {
  readonly team: readonly User[];
  /** The files of users that nobody can read. */
  readonly lost: readonly Problem[];
}

const guidesOf = ({ properties }: User): string[] => [properties?.[GUIDES] ?? []].flat().map(String);

/** Why a name stands for nobody on the team. That of whoever uses this computer joins with their first change, so it is fine. */
function whyNobody({ team, lost }: Team, by: string, you?: Pick<User, 'id' | 'name'>): string | undefined {
  const [why] = unclear(team, by);
  if (why !== undefined) return why;
  if (userNamed(team, by) || (you && (you.id === by || isCalled(you, by)))) return undefined;
  const names = team.length === 0 ? '' : `. Team users: ${team.map(({ name }) => name).join(', ')}`;
  return whyLost(by, lost) ?? `${by} is not on this project's team${names}`;
}

interface First {
  /** What somebody reads before anything else. */
  readonly says?: string;
  /** The IDs of the guides that they work by. */
  readonly guides?: readonly string[];
}

/** What somebody has to follow in the project in this folder, who works as `by` there if they have said so. */
export function firstFor(root: string, by: string | undefined, home: string): First {
  const other = whyOtherIn(root);
  if (other !== undefined) return { says: `Notice: ${other}` }; // or each file of the team would say it
  if (by === undefined) return {};
  const { users, lost } = teamIn(root);
  const team = Array.from(users, ([id, { name, type, about, instructions, properties }]): User => ({
    id,
    name,
    type,
    properties,
    ...(about !== null && { about }),
    ...(instructions !== undefined && { instructions }),
  }));
  const why = whyNobody({ team, lost }, by, triedYou(home).you);
  if (why !== undefined) return { says: `Notice: ${why}` };
  const agent = agentNamed(team, by);
  if (!agent) return {};
  const { name, about, instructions } = agent;
  const guides = guidesOf(agent);
  const who = `You are ${name}, an agent on this project's team.`;
  if (instructions !== undefined)
    return { says: `${who} Follow your instructions below:\n\n${instructions.trim()}`, guides };
  return { says: about === undefined ? who : `${who}\n\n${about.trim()}`, guides };
}

/** Whoever asks: their ID, or why nobody can tell. */
export type Me = { readonly id: string; readonly why?: undefined } | { readonly id?: undefined; readonly why: string };

/** Whoever works as `by`, or else the user of this computer. They need not be on the team yet. */
export function meIn({ setup }: Pick<Now, 'setup'>, home: string, by: string | undefined): Me {
  const { you, why = 'Glopper does not know who you are yet. Set up your user with glopper you NAME' } = triedYou(home);
  if (by === undefined) return you ? { id: you.id } : { why };
  const nobody = whyNobody({ team: setup.team, lost: lostUsers({ setup }) }, by, you);
  const id = userNamed(setup.team, by)?.id ?? you?.id;
  return nobody === undefined && id !== undefined ? { id } : { why: nobody ?? why };
}

/**
 * The users of a project, and the one who uses this computer. Once that one is on the team, they are called what they are
 * called there. `by` can name an agent, who works on the computer of somebody else. `notices` say what is wrong with any of it.
 */
export function teamAndYou({ setup }: Pick<Now, 'setup'>, home: string, by: string | undefined) {
  const { team } = setup;
  const users = team.map(shownUser);
  const { you: own, why } = triedYou(home);
  const you = users.find(({ id }) => id === own?.id) ?? shownYou(own);
  const agent = by === undefined ? undefined : agentNamed(team, by);
  const nobody = by === undefined ? undefined : whyNobody({ team, lost: lostUsers({ setup }) }, by, own);
  return {
    users,
    you,
    notices: [why, nobody].filter((one) => one !== undefined),
    ...(agent && {
      agent: { name: agent.name, isInstructed: agent.instructions !== undefined || guidesOf(agent).length > 0 },
    }),
  };
}
