/** What everything is called from now on. The same old name always gives the same new one, so a conversion can run again. */
import type { TaskEvent } from '#backend/files/events.ts';
import { idFor } from '#backend/files/ids.ts';
import { Unreadable } from '#backend/files/json.ts';
import type { OldUser } from './old.ts';

export type Who = NonNullable<TaskEvent['who']>;

/** A name the way the rules compare it. */
function plain(name: string): string {
  const letters = name.normalize('NFC').replaceAll(/[^\p{L}\p{M}\p{N}]/gu, '');
  return /[\p{L}\p{N}]/u.test(letters) ? letters.toUpperCase().toLowerCase() : name.trim();
}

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
    const alike = this.#team.filter(({ id, name }) => [id, name].some((one) => plain(one) === plain(by)));
    const user = this.#team.find(({ id }) => id === by) ?? alike[0];
    if (alike.length > 1 && user?.id !== by)
      throw new Unreadable(
        `${by} could be ${alike.map(({ id }) => id).join(' or ')}, so use one of these IDs here and in its comments, reviews and activity.jsonl`,
      );
    return user ? userId(user.id) : by;
  }

  who = ({ by, info }: { readonly by: string; readonly info?: Readonly<Record<string, string>> }): Who => ({
    by: this.called(by),
    ...(info && { info }),
  });
}
