/** What takes long in this Glopper and what came of it. Nobody knows of it any more once Glopper has ended. */
import type { Given, Taken } from '#calls/call.ts';
import { LASTING, type notifications as definition } from '#calls/notifications.ts';
import type { Here } from './here.ts';
import { refusalIn } from './refusal.ts';

type One = Given<(typeof definition)['gives']>['notifications'][number];
/** What there is to say of one besides how it goes. */
export type About = Pick<One, 'name' | 'version'>;

/** How many that are over it still lists. */
const MOST = 50;

interface Follows<Of> extends Pick<One, 'what' | 'project'> {
  readonly about: About;
  /** What is known of it only once it is done. None when nothing came of it. */
  readonly came: (given: Of) => About | null;
}

export class Notifications {
  readonly #all = new Map<string, One>();
  #changed = Promise.withResolvers<void>();

  /** Those of a project and of all. */
  of = (project: string | undefined): One[] =>
    [...this.#all.values()].filter((one) => one.project === undefined || one.project === project);

  /** Resolves with the next change of the list. */
  get next(): Promise<void> {
    return this.#changed.promise;
  }

  /** Lists it once it takes long, or when it fails sooner. Gives the same as the work. */
  async follow<Of>({ about, came, ...what }: Follows<Of>, work: () => Promise<Of>): Promise<Of> {
    const one: One = { id: crypto.randomUUID(), ...what, ...about };
    const timer = setTimeout(() => this.#put(one), LASTING).unref();
    const end = (isFailed: boolean, more?: About & { why?: string | undefined }) => {
      const { why, ...known } = more ?? {};
      this.#put({ ...one, ...known, ended: { at: new Date().toISOString(), isFailed, why } });
    };
    try {
      const given = await work();
      const known = came(given);
      if (!known) this.#drop(one.id);
      else if (this.#all.has(one.id)) end(false, known);
      return given;
    } catch (error) {
      end(true, { why: refusalIn(error) });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  #put(one: One): void {
    this.#all.set(one.id, one);
    const over = [...this.#all.values()].filter(({ ended }) => ended);
    for (const { id } of over.slice(0, -MOST)) this.#all.delete(id);
    this.#tell();
  }

  #drop(id: string): void {
    if (this.#all.delete(id)) this.#tell();
  }

  #tell(): void {
    this.#changed.resolve();
    this.#changed = Promise.withResolvers();
  }
}

export async function* notifications(
  here: Here,
  { project }: Taken<typeof definition>,
  leaves?: AbortSignal,
): AsyncGenerator<Given<(typeof definition)['gives']>> {
  const { notifications: all } = here;
  const { promise: left, resolve } = Promise.withResolvers<void>();
  leaves?.addEventListener('abort', () => resolve(), { once: true });
  const isLeft = () => leaves?.aborted === true;
  let told: string | undefined;
  while (!isLeft()) {
    const [{ next }, { nextEarly }] = [all, here]; // before it looks, or it could miss one
    const now = all.of(project).map((one) => {
      const waits = !one.ended && one.project !== undefined && here.isEarly(one.project);
      return waits ? Object.assign({ waits }, one) : one;
    });
    const said = JSON.stringify(now);
    if (said !== told) yield { notifications: now };
    told = said;
    await Promise.race([next, nextEarly, left]);
  }
}
