/** Takes a user off the team, with all that somebody else has to do from then on, and brings them back. */
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { All, Before, Changes } from '#backend/calls/does.ts';
import { archive, manage } from '#backend/files/team.ts';
import { namesake, type User, userNamed } from '#backend/rules/team.ts';
import { archivedCalled } from './archived.ts';
import { shownRecord, shownRows } from './shown.ts';
import { unassign } from './unassign.ts';

/** The ID of the user that somebody means. One who is archived already can have got work since then, from another branch. */
function whoIs({ db, items, setup }: Now, called: string): string {
  const user = userNamed(setup.team, called) ?? archivedCalled({ setup }, called);
  if (user) return user.id;
  return items.record(recordNamed(db, called, ['user'])).id;
}

const managerOf = ({ properties }: User) => properties?.['manager'];

/** Whoever uses this computer is back on the team with the next thing they write, so they would only seem to be gone. */
function refuseYou({ you }: Before, id: string): void {
  if (you?.id === id)
    throw new Refused(
      `You are ${you.name} on this computer, so your next change would restore you. Switch users with glopper you --as NAME first`,
    );
}

export const archiveUser: Changes<All['archiveUser']> = (now, takes, all) => {
  const { team, users } = now.setup;
  const id = whoIs(now, takes.name);
  refuseYou(now, id);
  const above = users.filter((one) => one.id === id).map(managerOf)[0];
  const manager = team.find((one) => one.id === above)?.id ?? null;
  // Those who are archived too, or they would come back to somebody who isn't there
  for (const one of users) if (managerOf(one) === id) manage(all, one.id, manager);
  const reports = team.filter((one) => managerOf(one) === id).map((one) => one.id);
  const work = unassign(now, id, takes, all);
  archive(all, id, true);
  return (after) => {
    const { rows, names } = shownRows(after, [...work, ...reports]);
    const shown = shownRecord(id)(after);
    return {
      ...shown,
      names: { ...names, ...shown.names },
      work: rows.slice(0, work.length),
      reports: rows.slice(work.length),
    };
  };
};

export const restoreUser: Changes<All['restoreUser']> = (now, { name }, all) => {
  const { setup } = now;
  const user = archivedCalled(now, name);
  if (!user) {
    const there = userNamed(setup.team, name);
    throw new Refused(there ? `${there.name} is not archived` : `No archived user is named ${name}`);
  }
  if (namesake(setup.team, user))
    throw new Refused(`Another user in ${setup.name} is already named ${user.name}. Archive that user first`);
  archive(all, user.id, false);
  return shownRecord(user.id);
};
