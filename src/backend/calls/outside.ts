/** What Glopper gets from GitHub for the page: libraries, and which versions there are. Each is asked again only after a while. */
import { type Library, libraryAt, SOON } from '#backend/extensions/library.ts';
import { newestOf, type World } from '#backend/extensions/source.ts';
import { Unreadable } from '#backend/files/json.ts';
import { oneAtATime } from './patience.ts';
import { Refused } from './refusal.ts';
import { Said } from './said.ts';

const MINUTE = 60_000;

type Newest = Awaited<ReturnType<typeof newestOf>>;

export class Outside {
  readonly #world: Pick<World, 'get' | 'run'>;
  readonly #libraries = new Said<Library>(MINUTE);
  readonly #newest = new Said<Newest>(60 * MINUTE);
  /** What each library listed last. */
  readonly #listed = new Map<string, Library>();
  /** What each repo said last, which still counts while nobody can ask it. */
  readonly #known = new Map<string, Newest>();
  readonly #inLine = oneAtATime();

  constructor(world: Pick<World, 'get' | 'run'>) {
    this.#world = world;
  }

  /** What is wrong in the file of a library stays so, however often somebody reads it. */
  #read = async (address: string): Promise<Library> => {
    try {
      const library = await libraryAt(address, this.#world.get);
      this.#listed.set(address, library);
      return library;
    } catch (error) {
      throw error instanceof Unreadable ? new Refused(error.message, undefined, { isFinal: true }) : error;
    }
  };

  /** `retries` is for whoever pressed something for it, so it never says only that it failed a moment ago. */
  library = (address: string, options?: { readonly retries: boolean }): Promise<Library> =>
    this.#libraries.get(address, () => this.#read(address), options);

  lastLibrary = (address: string): Library | undefined => this.#listed.get(address);

  /** As it is right now, for whoever decides whether to trust it. */
  libraryNow = (address: string): Promise<Library> => this.#libraries.again(address, () => this.#read(address));

  /** With `again` it asks right now, for whoever pressed something for it. */
  newest = (repo: string, { again = false } = {}): Promise<Newest> => {
    const ask = async () => {
      const newest = await newestOf(repo, this.#world.get, SOON);
      this.#known.set(repo, newest);
      return newest;
    };
    return again ? this.#newest.again(repo, ask) : this.#newest.get(repo, ask);
  };

  lastNewest = (repo: string): Newest => this.#known.get(repo);

  /** Installs, updates or takes off one after the other, however often somebody clicks. */
  inLine = <Of>(work: (world: World) => Promise<Of>): Promise<Of> =>
    this.#inLine('', Promise.resolve(), () => work({ ...this.#world, tell: () => {} }));
}

const refuse = () => Promise.reject(new Refused('Glopper cannot reach GitHub from here'));
/** For whoever has nothing to get. */
export const NOWHERE = new Outside({ get: refuse, run: refuse });
