/** What Glopper gets from GitHub for the page: libraries, and which versions there are. Each is asked again only after a while. */
import { type Library, libraryAt, SOON } from '#backend/extensions/library.ts';
import { newestOf, type World } from '#backend/extensions/source.ts';
import { oneAtATime } from './patience.ts';
import { Refused } from './refusal.ts';
import { Said } from './said.ts';

const MINUTE = 60_000;

export class Outside {
  readonly #world: Pick<World, 'get' | 'run'>;
  readonly #libraries = new Said<Library>(MINUTE);
  readonly #newest = new Said<Awaited<ReturnType<typeof newestOf>>>(60 * MINUTE);
  readonly #inLine = oneAtATime();

  constructor(world: Pick<World, 'get' | 'run'>) {
    this.#world = world;
  }

  library = (address: string): Promise<Library> =>
    this.#libraries.get(address, () => libraryAt(address, this.#world.get));

  /** As it is right now, for whoever decides whether to trust it. */
  libraryNow = (address: string): Promise<Library> =>
    this.#libraries.again(address, () => libraryAt(address, this.#world.get));

  newest = (repo: string): ReturnType<typeof newestOf> =>
    this.#newest.get(repo, () => newestOf(repo, this.#world.get, SOON));

  /** Installs, updates or takes off one after the other, however often somebody clicks. */
  inLine = <Of>(work: (world: World) => Promise<Of>): Promise<Of> =>
    this.#inLine('', Promise.resolve(), () => work({ ...this.#world, tell: () => {} }));
}

const refuse = () => Promise.reject(new Refused('Glopper cannot reach GitHub from here'));
/** For whoever has nothing to get. */
export const NOWHERE = new Outside({ get: refuse, run: refuse });
