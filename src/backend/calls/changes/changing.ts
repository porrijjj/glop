import type { Before, Changes } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import type { Question, Work } from '#backend/calls/looks.ts';
import { asNow, type You, youIn } from '#backend/files/you.ts';
import { namesake } from '#backend/rules/team.ts';
import type { Given, Signed, Taken } from '#calls/call.ts';
import { isNamedIn, isUpToDate, refuseNamesake, withThem } from './on-team.ts';
import { remarking } from './remarking.ts';
import { signedBy } from './signed.ts';

/** What a change needs besides what it is asked for. */
interface Needs<Takes> {
  readonly brings?: (here: Here, takes: Takes) => Promise<Pick<Before, 'added'>>;
  /** Refuses whoever isn't on the team, or who doesn't say who they are. */
  readonly signs?: (now: Before, takes: Takes) => void;
}

/**
 * Makes a change in its project while nobody else can. It has its place in line at once. Who asks for it is read meanwhile, since
 * by its turn somebody else can be the user, and so is what `brings` gets from elsewhere. What they are called is read in its
 * turn, or the project would get back a name that they no longer have. Nothing else changes a project for a call, so this is
 * where each of them asks for a user of its team.
 */
export const changing = <Of extends Signed>(
  makes: Changes<Of>,
  { brings, signs = signedBy }: Needs<Omit<Taken<Of>, 'project'>> = {},
): ((here: Here, takes: Taken<Of>) => Promise<Given<Of['gives']>>) => {
  const changes = remarking<Of>((now, takes, all) => {
    signs(now, takes);
    return makes(now, takes, all);
  });
  return (here, { project, ...takes }) => {
    let you: You | undefined;
    const work = async (): Promise<Work<Question<Given<Of['gives']>>>> => {
      const [asking, brought] = await Promise.all([youIn(here.keeps), brings?.(here, takes)]);
      you = asking;
      return (before, all) => {
        const now = { ...before, ...brought };
        if (!you || isUpToDate(now, you)) return changes({ ...now, you }, takes, all);
        if (!namesake(now.setup.team, you)) return withThem(you, now, all, (then) => changes(then, takes, all));
        if (isNamedIn(you, JSON.stringify(takes))) refuseNamesake(now, you);
        return changes({ ...now, you }, takes, all);
      };
    };
    return here.change(project, work(), async () => {
      if (you) you = await asNow(here.keeps, you);
    });
  };
};
