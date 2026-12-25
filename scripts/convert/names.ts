/** What everything is called from now on. The same old name always gives the same new one, so a conversion can run again. */
import type { TaskEvent } from '#backend/files/events.ts';
import { idFor } from '#backend/files/ids.ts';
import { Unreadable } from '#backend/files/json.ts';
import { unclear, userNamed } from '#backend/rules/team.ts';
import type { OldUser } from './old.ts';

export type Who = NonNullable<TaskEvent['who']>;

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

  called(by: string): string {
    const [problem] = unclear(this.#team, by);
    if (problem !== undefined) throw new Unreadable(`${problem} here and in its comments, reviews and activity.jsonl`);
    const user = userNamed(this.#team, by);
    return user ? userId(user.id) : by;
  }

  who = ({ by, info }: { readonly by: string; readonly info?: Readonly<Record<string, string>> }): Who => ({
    by: this.called(by),
    ...(info && { info }),
  });
}
