/** Brings the files that somebody adds to what they write to Glopper. In the draft they are once they are there. */
import { z } from 'zod';
import { LARGEST, type Added } from '#calls/comments.ts';
import { fileTypeId, url, type DraftId, type ProjectId } from '#calls/shapes/ids.ts';
import { newDraftId } from './draft-id.ts';
import { follow } from './notifications.ts';

/** One that is on its way. */
export type Coming = Pick<Added, 'id' | 'name'>;

const NONE: readonly Coming[] = [];
const answer = z.object({ type: fileTypeId.nullable() });

/** Where Glopper has one until it is sent. */
export const unsentAt = (project: ProjectId, { id, name }: Coming) =>
  url.parse(`/unsent/${[project, id, name].map(encodeURIComponent).join('/')}`);

interface Into {
  /** Puts one into the draft at this place. */
  readonly put: (place: string, file: Added) => void;
  /** Something else is there to see. */
  readonly tell: () => void;
}

export class Adding {
  readonly #project: ProjectId;
  readonly #into: Into;
  readonly #coming = new Map<string, readonly Coming[]>();
  readonly #failed = new Map<string, string>();
  /** One after the other, so they stand in the order somebody chose. */
  readonly #last = new Map<string, Promise<void>>();

  constructor(project: ProjectId, into: Into) {
    this.#project = project;
    this.#into = into;
  }

  coming = (place: string): readonly Coming[] => this.#coming.get(place) ?? NONE;

  /** The name of one that is still on its way to any place. */
  first = (): string | undefined => this.#coming.values().next().value?.[0]?.name;

  /** Why the last ones were not added. */
  failed = (place: string): string | undefined => this.#failed.get(place);

  add(place: string, files: readonly File[]): void {
    this.#failed.delete(place);
    const large = files.filter(({ size }) => size > LARGEST);
    if (large.length > 0)
      this.#failed.set(
        place,
        `Could not attach ${large.map(({ name }) => name).join(', ')}. Files can be up to ${LARGEST / 1e6} MB.`,
      );
    for (const file of files) if (!large.includes(file)) this.#begin(place, file);
    this.#into.tell();
  }

  /** Forgets one that is still on its way, or all of them. */
  leave(place: string, id?: DraftId): void {
    this.#failed.delete(place);
    this.#set(place, id === undefined ? NONE : this.coming(place).filter((one) => one.id !== id));
  }

  /** Waits for those on their way, and gives whether nothing is missing then. */
  async arrived(place: string): Promise<boolean> {
    if (this.coming(place).length === 0) return true;
    await this.#last.get(place);
    return !this.#failed.has(place);
  }

  #begin(place: string, file: File): void {
    const one = { id: newDraftId(), name: file.name || 'file' };
    this.#coming.set(place, [...this.coming(place), one]);
    const before = this.#last.get(place) ?? Promise.resolve();
    this.#last.set(
      place,
      before.then(() => this.#bring(place, one, file)),
    );
  }

  async #bring(place: string, one: Coming, file: File): Promise<void> {
    const isWanted = () => this.coming(place).includes(one);
    if (!isWanted()) return;
    try {
      const { id, name } = one;
      const job = { id, project: this.#project, title: `Attaching ${name}`, done: `${name} attached` };
      const { type } = await follow(job, this.#send(one, file));
      if (isWanted()) this.#into.put(place, { ...one, bytes: file.size, type });
    } catch {
      if (isWanted()) this.#failed.set(place, `Could not attach ${one.name}. Try again.`);
    }
    this.#set(
      place,
      this.coming(place).filter((other) => other !== one),
    );
  }

  async #send(one: Coming, file: File) {
    const response = await fetch(unsentAt(this.#project, one), { method: 'PUT', body: file });
    if (!response.ok) throw new Error(`${response.status} for ${one.name}`);
    return answer.parse(await response.json());
  }

  #set(place: string, all: readonly Coming[]): void {
    if (all.length > 0) this.#coming.set(place, all);
    else this.#coming.delete(place);
    this.#into.tell();
  }
}
