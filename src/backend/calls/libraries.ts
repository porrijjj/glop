/** The libraries that somebody trusts, and what each lists. */
import type { Library } from '#backend/extensions/library.ts';
import { distrust, librariesOn, OURS, trust } from '#backend/files/libraries.ts';
import { isSameRepo, nameOf, repo } from '#backend/files/repo.ts';
import type { Here } from './here.ts';
import { refusalIn, Refused } from './refusal.ts';

export { OURS } from '#backend/files/libraries.ts';
export { Outside } from './outside.ts';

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
  if (address === undefined) throw new Refused(`${library} is not one of your libraries`);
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

/** Gives its address. */
export function removeLibrary(home: string, said: string): string {
  const address = addressIn(said);
  if (isSameRepo(address, OURS)) throw new Refused(`${OURS} comes with Glopper and cannot be removed`);
  if (!distrust(home, address)) throw new Refused(`${address} is not one of your libraries`);
  return address;
}
