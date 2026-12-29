import type { Given, Taken } from '#calls/call.ts';
import type { watch as definition } from '#calls/projects.ts';
import type { Here } from './here.ts';
import { pause, StillReading } from './patience.ts';
import { refusalIn } from './refusal.ts';

/** At most five changes a second, so a page that asks again after each one keeps up. */
const PAUSE = 200;

type Version = Pick<Given<(typeof definition)['gives']>, 'version' | 'why'>;

/** What there is to know about some projects now. One that takes long never keeps the others waiting. */
class Versions {
  readonly #here: Here;
  readonly #known = new Map<string, Version>();
  readonly #asking = new Map<string, Promise<void>>();
  /** The last mistake of Glopper itself in each project, so that it is written down only once. */
  readonly #mistakes = new Map<string, string>();

  constructor(here: Here) {
    this.#here = here;
  }

  get = (id: string): Version | undefined => this.#known.get(id);

  /** Asks for the version of a project, unless that is still going on. */
  ask(id: string): Promise<void> {
    const asking = this.#asking.get(id) ?? this.#find(id).finally(() => this.#asking.delete(id));
    this.#asking.set(id, asking);
    return asking;
  }

  /** Resolves with the first read of any of these that goes on. None once there is something to know about each. */
  coming = (ids: readonly string[]): Promise<void>[] =>
    ids.flatMap((id) => (this.#known.has(id) ? [] : (this.#asking.get(id) ?? [])));

  /** Without a version while nobody can look at it, such as when it is gone. It may come back. */
  async #find(id: string): Promise<void> {
    try {
      this.#known.set(id, { version: await this.#here.version(id) });
      this.#mistakes.delete(id);
    } catch (error) {
      if (error instanceof StillReading) return;
      const why = refusalIn(error);
      this.#known.set(id, {
        version: null,
        why: why ?? 'Something went wrong reading this project.',
      });
      if (why !== undefined || this.#mistakes.get(id) === String(error)) return;
      this.#mistakes.set(id, String(error));
      console.error(id, error);
    }
  }
}

export async function* watch(
  here: Here,
  { project: only }: Taken<typeof definition>,
  left?: AbortSignal,
): AsyncGenerator<Given<(typeof definition)['gives']>> {
  const versions = new Versions(here);
  const told = new Map<string, string>();
  const isLeft = () => left?.aborted === true;
  // Nothing else ends it while there is nothing to tell
  while (!isLeft()) {
    const ids = only === undefined ? here.ids : [only];
    await Promise.race([Promise.all(ids.map((id) => versions.ask(id))), pause(PAUSE)]);
    for (const project of ids) {
      const [known, read] = [versions.get(project), here.read(project)];
      if (!known && read === undefined) continue;
      const now = { project, version: null, ...known, ...(read !== undefined && { read }) };
      const said = JSON.stringify(now);
      if (told.get(project) === said) continue;
      told.set(project, said);
      yield now;
    }
    await Promise.race([pause(PAUSE), ...versions.coming(ids)]); // a page shows nothing until it hears that
  }
}
