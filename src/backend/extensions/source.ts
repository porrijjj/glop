/** Where an extension comes from: a folder or a ZIP on this computer, a ZIP on a website, or a repo on GitHub. */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { Unreadable } from '#backend/files/json.ts';
import { realPath } from '#backend/files/real-path.ts';
import { isOlder } from '#backend/files/version.ts';
import { NotSaved, wordedAt } from '#backend/files/write.ts';
import { wayOut } from '#backend/rules/way-out.ts';

/** What an installation needs from outside. */
export interface World {
  /** Gets a file from a website, which is refused when it is larger than `most`. `patience` is how long that may take, in ms. */
  readonly get: (address: string, most: number, patience?: number) => Promise<Buffer>;
  /** Says something at once, before it goes on. */
  readonly tell: (line: string) => void;
  /** Runs a program in a folder and gives how it ended. When it `isAside`, what it prints is no answer to anybody. */
  readonly run: (
    program: string,
    args: readonly string[],
    options: { readonly folder: string; readonly isAside: boolean },
  ) => Promise<number>;
}

/** A ZIP, with the address that always gives this very one. One from this computer has only a path. */
export interface Got {
  readonly zip: Buffer;
  readonly from: string;
  readonly isElsewhere: boolean;
  /** What to say as well when its format is too old, for one from a repo. */
  readonly ifOlder?: string;
}

/** The most that is downloaded for one extension, or for one program. */
const LARGEST = 200_000_000;
/** The names of all versions of a repo. */
const NAMES = 20_000_000;

export const hashOf = (content: Buffer) => createHash('sha256').update(content).digest('hex');

export const zipFrom = (address: string, { get }: World) => get(address, LARGEST);

/** Refuses any but the one with this fingerprint. */
export function refuseOther(content: Buffer, sha256: string, why: string): void {
  if (hashOf(content) !== sha256) throw new NotSaved(`${why} (SHA-256 fingerprint did not match)`);
}

const GITHUB = /^(?:www\.)?github\.com$/u;
/** The path of a repo there, which can name one of its versions. */
const REPO = /^\/([\w-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/(.+?))?\/?$/u;
const COMMIT = /^[0-9a-f]{40}$/u;
/** A tag that stands for a commit by way of a text of its own has a second line with that commit. */
const TAG = /([0-9a-f]{40}) refs\/tags\/([^\s^]+)(?:\^\{\})?\n/gu;
const VERSION = /^v?(\d+\.\d+\.\d+)$/u;

const versionOf = (tag: string) => VERSION.exec(tag)?.[1] ?? '';

/** The tags of a repo, each with the commit it stands for. */
async function tagsOf(repo: string, get: World['get'], patience?: number): Promise<ReadonlyMap<string, string>> {
  // What Git asks a repo first. Everybody may ask it as often as they like, also without Git
  const said = (await get(`${repo}.git/info/refs?service=git-upload-pack`, NAMES, patience)).toString();
  return new Map(Array.from(said.matchAll(TAG), ([, commit = '', tag = '']) => [tag, commit]));
}

function newestIn(tags: ReadonlyMap<string, string>) {
  const [newest] = [...tags]
    .map(([tag, commit]) => ({ version: versionOf(tag), commit }))
    .filter(({ version }) => version !== '')
    .toSorted((a, b) => (isOlder(a.version, b.version) ? 1 : -1));
  return newest;
}

/** The newest version of a repo. None while it has no tag for one. */
export const newestOf = async (repo: string, get: World['get'], patience?: number) =>
  newestIn(await tagsOf(repo, get, patience));

/** The newest version, or the tag that somebody named, as the commit it stands for. */
async function commitOf(repo: string, named: string | undefined, { get }: World): Promise<string> {
  if (named !== undefined && COMMIT.test(named)) return named;
  const tags = await tagsOf(repo, get);
  if (named !== undefined) {
    const found = tags.get(named);
    if (found === undefined)
      throw new NotSaved(`Tag ${named} not found in ${repo}. Use an existing tag or full commit hash`);
    return found;
  }
  const newest = newestIn(tags);
  if (!newest) {
    const page = `${repo} hasn’t published a version tag yet (such as v1.2.0).`;
    throw new NotSaved({ page, typed: `${page} Add /tree/COMMIT to install a specific commit.` });
  }
  return newest.commit;
}

/** The tag or the commit at the end of an address. */
function namedIn(address: string, said: string): string {
  if (said.includes('/'))
    throw new NotSaved(
      `${address} must end with a tag or commit hash. If the tag is ${said}, encode each / as %2F: ${said.replaceAll('/', '%2F')}`,
    );
  try {
    return decodeURIComponent(said);
  } catch {
    throw new NotSaved(`${address} has invalid percent-encoding. Encode literal % in a tag as %25`);
  }
}

async function fromElsewhere(address: string, world: World): Promise<Got> {
  const { tell } = world;
  const url = new URL(address);
  const [, owner, name, said] = GITHUB.test(url.hostname) ? (REPO.exec(url.pathname) ?? []) : [];
  if (owner !== undefined && name !== undefined) {
    const named = said === undefined ? said : namedIn(address, said);
    const repo = `https://github.com/${owner}/${name}`;
    const from = `${repo}/tree/${await commitOf(repo, named, world)}`;
    tell(`Downloading ${from}`);
    const zip = await zipFrom(`${from.replace('/tree/', '/archive/')}.zip`, world);
    const ifOlder = named === undefined ? 'There is no newer version yet.' : wayOut.newest(repo);
    return { zip, from, isElsewhere: true, ifOlder };
  }
  const [, sha256] = url.hash.split('#sha256=');
  url.hash = '';
  const file = url.href;
  if (!url.pathname.toLowerCase().endsWith('.zip'))
    throw new NotSaved(`${address} is not a valid ZIP URL or repo URL such as https://github.com/OWNER/NAME`);
  tell(`Downloading ${file}`);
  const zip = await zipFrom(file, world);
  if (sha256 !== undefined) refuseOther(zip, sha256, `${file} returned a different file than expected`);
  return { zip, from: `${file}#sha256=${hashOf(zip)}`, isElsewhere: true };
}

/** Why it can't be used. One that is too old also says whether there can be a newer one than it. */
export function whyUnusable(error: unknown, { ifOlder }: Pick<Got, 'ifOlder'>): unknown {
  const isTooOld = error instanceof Error && error.cause instanceof Unreadable && error.cause.format === 'older';
  if (!isTooOld || ifOlder === undefined) return error;
  return new NotSaved(`${error.message}. ${ifOlder}`, { cause: error, isFinal: true });
}

/** What somebody named, from the folder they are in. A folder is used where it really is, so it has nothing to get. */
export function sourceOf(said: string, folder: string, world: World): Promise<Got> | Got | { readonly folder: string } {
  if (/^https:/iu.test(said) && URL.canParse(said)) return fromElsewhere(said, world);
  if (/^[a-z]{2,}:/iu.test(said)) throw new NotSaved(`Unsupported URL: ${said}. Use an https:// URL`);
  const file = resolve(folder, said);
  const found = wordedAt(file, () => statSync(file, { throwIfNoEntry: false }));
  if (found?.isDirectory() === true) return { folder: wordedAt(file, realPath) };
  const [host = ''] = said.split('/');
  if (!found && GITHUB.test(host.toLowerCase())) return fromElsewhere(`https://${said}`, world);
  if (found?.isFile() !== true) throw new NotSaved(`Folder or ZIP file not found: ${file}`);
  return { zip: wordedAt(file, () => readFileSync(file)), from: file, isElsewhere: false };
}
