/** The libraries that somebody trusts, and what each lists. */
import type { Library } from '#backend/extensions/library.ts';
import { hashOf } from '#backend/rules/hash.ts';
import { distrust, isBuiltIn, librariesIn, OURS, trust } from '#backend/files/libraries.ts';
import { isSameRepo, nameOf, repo } from '#backend/files/repo.ts';
import type { Keeps } from '#backend/files/keeps.ts';
import type { Here } from './here.ts';
import { isFinal, refusalIn, Refused } from './refusal.ts';

export { Outside } from './outside.ts';

type Around = Pick<Here, 'keeps' | 'outside'>;

type Unread = { id: string; address: string; why: string; isFinal: boolean };

/** Each with what it lists, or why nobody can tell. */
export async function librariesFor({ keeps, outside }: Around, retries = false) {
  const { all } = await librariesIn(keeps);
  return Promise.all(
    all.map(async (address): Promise<Library | Unread> => {
      try {
        return await outside.library(address, { retries });
      } catch (error) {
        const why = refusalIn(error);
        if (why === undefined) throw error;
        return { id: nameOf(address), address, why, isFinal: isFinal(error) };
      }
    }),
  );
}

/** One that a trusted library lists. `library` is its ID, so nobody can name another address. */
export async function listedIn({ keeps, outside }: Around, library: string, id: string) {
  const address = (await librariesIn(keeps)).all.find((one) => nameOf(one) === library);
  if (address === undefined) throw new Refused(`${library} is not in your libraries`);
  const listed = (await outside.library(address, { retries: true })).extensions.find((one) => one.id === id);
  if (!listed) throw new Refused(`${library} no longer includes extension ${id}.`, undefined, { isFinal: true });
  return listed;
}

/** The address as Glopper writes it, however somebody typed it. */
function addressIn(said: string): string {
  const { data } = repo.safeParse(
    said.replace(/^(?:https:\/\/)?(?:www\.)?(?=github\.com\/)/iu, 'https://').replace(/(?:\.git)?\/?$/u, ''),
  );
  if (data === undefined)
    throw new Refused(`${said} isn’t a GitHub repo link. Use a link like https://github.com/OWNER/NAME.`, undefined, {
      isFinal: true,
    });
  return data;
}

/** Only one that can be read. */
export async function addLibrary({ keeps, outside }: Around, said: string) {
  const library = await outside.library(addressIn(said));
  return { library, isNew: await trust(keeps, library.address) };
}

/** What a repo lists, before anybody trusts it. `seen` stands for all of it. */
export async function newLibrary({ keeps, outside }: Around, said: string) {
  const library = await outside.libraryNow(addressIn(said));
  if ((await librariesIn(keeps)).all.some((one) => isSameRepo(one, library.address)))
    throw new Refused(`${library.name} is already added.`, undefined, { isFinal: true });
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
  return { ...now, isAdded: now.seen === seen && (await trust(around.keeps, now.library.address)) };
}

/** Takes one off by its ID, unless it is gone already. */
export async function removeKnown(keeps: Keeps, library: string): Promise<void> {
  const address = (await librariesIn(keeps)).all.find((one) => nameOf(one) === library);
  if (address !== undefined) await removeLibrary(keeps, address);
}

/** Gives its address. */
export async function removeLibrary(keeps: Keeps, said: string): Promise<string> {
  const address = addressIn(said);
  if (isBuiltIn(address)) throw new Refused(`${OURS} is a built-in library and cannot be removed`);
  if (!(await distrust(keeps, address))) throw new Refused(`${address} is not in your libraries`);
  return address;
}
