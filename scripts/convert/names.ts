/** What everything is called from now on. The same old name always gives the same new one, so a conversion can run again. */
import { RENAMED } from '#backend/rules/definitions.ts';
import type { TaskEvent } from '#backend/files/events.ts';
import { idFor } from '#backend/files/ids.ts';
import { Unreadable } from '#backend/files/json.ts';
import { unclear, userNamed } from '#backend/rules/team.ts';
import type { OldUser } from './old.ts';

type Who = NonNullable<TaskEvent['who']>;
type Named = { readonly user: string } | { readonly name: string };

export const taskId = (id: string): string => idFor('task', id);
export const assetId = (id: string): string => idFor('asset', id);
export const userId = (id: string): string => idFor('user', id);
export const eventId = (record: string, ...what: string[]): string => idFor('event', record, ...what);

/** Anyone on the team by their ID, however their name was written, and anyone else as they were called. */
export class People {
  readonly #team: readonly OldUser[];

  constructor(team: readonly OldUser[]) {
    this.#team = team;
  }

  named(by: string): Named {
    const [problem] = unclear(this.#team, by);
    if (problem !== undefined) throw new Unreadable(`${problem} here and in its comments, reviews and activity.jsonl`);
    const user = userNamed(this.#team, by);
    return user ? { user: userId(user.id) } : { name: by };
  }

  /** The same as one text. */
  called(by: string): string {
    const one = this.named(by);
    return 'user' in one ? one.user : one.name;
  }

  who = ({ by, info }: { readonly by: string; readonly info?: Readonly<Record<string, string>> }): Who => ({
    ...this.named(by),
    ...(info && { info: renamed(info) }),
  });
}

/** What is known about an event, by the names of this version. */
export const renamed = (info: Readonly<Record<string, string>>) =>
  Object.fromEntries(Object.entries(info).map(([id, value]) => [RENAMED[id]?.id ?? id, value]));
