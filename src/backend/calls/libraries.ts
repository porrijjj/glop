/** The libraries that somebody trusts, and what each lists. */
import type { Library } from '#backend/extensions/library.ts';
import { hashOf } from '#backend/extensions/source.ts';
import { distrust, isBuiltIn, librariesOn, OURS, trust } from '#backend/files/libraries.ts';
import { isSameRepo, nameOf, repo } from '#backend/files/repo.ts';
import type { Here } from './here.ts';
import { refusalIn, Refused } from './refusal.ts';

export { Outside } from './outside.ts';

export const count = (all: readonly unknown[]) => `${all.length} ${all.length === 1 ? 'extension' : 'extensions'}`;

type Around = Pick<Here, 'home' | 'outside'>;

/** Each with what it lists, or why nobody can tell. */
export const librariesFor = ({ home, outside }: Around) =>
  Promise.all(
    librariesOn(home).all.map(async (address): Promise<Library | { id: string; address: string; why: string }> => {
      try {
        return await outside.library(address);
      } catch (error) {
        const why = refusalIn(error);
        if (why === undefined) throw error;
        return { id: nameOf(address), address, why };
      }
    }),
  );

/** One that a trusted library lists. `library` is its ID, so nobody can name another address. */
export async function listedIn({ home, outside }: Around, library: string, id: string) {
  const address = librariesOn(home).all.find((one) => nameOf(one) === library);
  if (address === undefined) throw new Refused(`${library} is not in your libraries`);
  const listed = (await outside.library(address)).extensions.find((one) => one.id === id);
  if (!listed) throw new Refused(`${library} does not list extension ${id}`);
  return listed;
}

/** The address as Glopper writes it, however somebody typed it. */
function addressIn(said: string): string {
  const { data } = repo.safeParse(
    said.replace(/^(?:https:\/\/)?(?:www\.)?(?=github\.com\/)/iu, 'https://').replace(/(?:\.git)?\/?$/u, ''),
  );
  if (data === undefined) throw new Refused(`${said} is not a repo URL such as https://github.com/OWNER/NAME`);
  return data;
}

/** Only one that can be read. */
export async function addLibrary({ home, outside }: Around, said: string) {
  const library = await outside.library(addressIn(said));
  return { library, isNew: trust(home, library.address) };
}

/** What a repo lists, before anybody trusts it. `seen` stands for all of it. */
export async function newLibrary({ home, outside }: Around, said: string) {
  const library = await outside.libraryNow(addressIn(said));
  if (librariesOn(home).all.some((one) => isSameRepo(one, library.address)))
    throw new Refused(`Already added ${library.name}: ${count(library.extensions)}`);
  return { library, seen: hashOf(Buffer.from(JSON.stringify(library))) };
}

/** The same for the page. */
export const shownLibrary = ({ library: { id, name, extensions }, seen }: Awaited<ReturnType<typeof newLibrary>>) => ({
  id,
  name,
  extensions,
  seen,
});

/** Adds it only when it still says what somebody has seen. */
export async function addSeen(around: Around, said: string, seen: string) {
  const now = await newLibrary(around, said);
  return { ...now, isAdded: now.seen === seen && trust(around.home, now.library.address) };
}

/** Takes one off by its ID. */
export function removeKnown(home: string, library: string): void {
  const address = librariesOn(home).all.find((one) => nameOf(one) === library);
  if (address === undefined) throw new Refused(`${library} is not in your libraries`);
  removeLibrary(home, address);
}

/** Gives its address. */
export function removeLibrary(home: string, said: string): string {
  const address = addressIn(said);
  if (isBuiltIn(address)) throw new Refused(`${OURS} is a built-in library and cannot be removed`);
  if (!distrust(home, address)) throw new Refused(`${address} is not in your libraries`);
  return address;
}
