/** What an agent on the team should follow in a project. */
import { teamIn } from '#backend/files/team.ts';
import { agentNamed, unclear, type User, userNamed } from '#backend/rules/team.ts';
import { whyLost } from './changes/unread-team.ts';

/** What it reads first. It says why when nobody can tell what that is, since the agent would never know. */
export function firstFor(root: string, by: string): string | undefined {
  const { users, lost } = teamIn(root);
  const team = Array.from(users, ([id, { name, type, about }]): User => ({
    id,
    name,
    type,
    ...(about !== null && { about }),
  }));
  const [why] = unclear(team, by);
  if (why !== undefined) return why;
  if (!userNamed(team, by)) return whyLost(by, lost);
  const agent = agentNamed(team, by);
  if (agent?.about === undefined) return undefined;
  return `You are ${agent.name}, an agent on the team of this project. Follow your description there:\n\n${agent.about.trim()}`;
}
