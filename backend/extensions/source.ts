/** Where an extension comes from: a folder or a ZIP on this computer, a ZIP on a website, or a repo on GitHub. */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { isOlder } from '#backend/files/version.ts';
import { NotSaved } from '#backend/files/write.ts';

/** What an installation needs from outside. */
export interface World {
  /** Gets a file from a website, which is refused when it is larger than `most`. */
  readonly get: (address: string, most: number) => Promise<Buffer>;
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
}

/** The most that is downloaded for one extension. */
const LARGEST = 200_000_000;
/** The names of all versions of a repo. */
const NAMES = 20_000_000;

export const hashOf = (content: Buffer) => createHash('sha256').update(content).digest('hex');

function refuseOther(address: string, content: Buffer, sha256: string): void {
  if (hashOf(content) !== sha256)
    throw new NotSaved(`${address} gives another file than it did before, so nothing of it is used`);
}

const REPO = /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+?)(?:\.git)?(?:\/tree\/([^/?#]+))?\/?$/u;
const COMMIT = /^[0-9a-f]{40}$/u;
/** A tag that stands for a commit by way of a text of its own has a second line with that commit. */
const TAG = /([0-9a-f]{40}) refs\/tags\/([^\s^]+)(?:\^\{\})?\n/gu;
const VERSION = /^v?(\d+\.\d+\.\d+)$/u;

const versionOf = (tag: string) => VERSION.exec(tag)?.[1] ?? '';

/** The newest version, or the tag that somebody named, as the commit it stands for. */
async function commitOf(repo: string, named: string | undefined, { get }: World): Promise<string> {
  if (named !== undefined && COMMIT.test(named)) return named;
  // What Git asks a repo first. Everybody may ask it as often as they like, also without Git
  const said = (await get(`${repo}.git/info/refs?service=git-upload-pack`, NAMES)).toString();
  const tags = new Map(Array.from(said.matchAll(TAG), ([, commit = '', tag = '']) => [tag, commit]));
  if (named !== undefined) {
    const found = tags.get(decodeURIComponent(named));
    if (found === undefined) throw new NotSaved(`${repo} has no tag ${named}. Name a tag or a whole commit`);
    return found;
  }
  const [newest = ''] = [...tags.keys()]
    .filter((tag) => versionOf(tag) !== '')
    .toSorted((a, b) => (isOlder(versionOf(a), versionOf(b)) ? 1 : -1));
  const commit = tags.get(newest);
  if (commit === undefined)
    throw new NotSaved(
      `${repo} has no version yet, which is a tag such as v1.2.0. Add /tree/ and a commit to use that`,
    );
  return commit;
}

async function fromElsewhere(address: string, world: World): Promise<Got> {
  const { get, tell } = world;
  const [, owner, name, named] = REPO.exec(address) ?? [];
  if (owner !== undefined && name !== undefined) {
    const repo = `https://github.com/${owner}/${name}`;
    const from = `${repo}/tree/${await commitOf(repo, named, world)}`;
    tell(`Getting ${from}`);
    return { zip: await get(`${from.replace('/tree/', '/archive/')}.zip`, LARGEST), from, isElsewhere: true };
  }
  const [file = '', sha256] = address.split('#sha256=');
  if (!new URL(file).pathname.toLowerCase().endsWith('.zip'))
    throw new NotSaved(`${address} is neither a ZIP nor a repo such as https://github.com/OWNER/NAME`);
  tell(`Getting ${file}`);
  const zip = await get(file, LARGEST);
  if (sha256 !== undefined) refuseOther(file, zip, sha256);
  return { zip, from: `${file}#sha256=${hashOf(zip)}`, isElsewhere: true };
}

/** What somebody named, from the folder they are in. A folder is used where it is, so it has nothing to get. */
export function sourceOf(said: string, folder: string, world: World): Promise<Got> | Got | { readonly folder: string } {
  if (said.startsWith('https:') && URL.canParse(said)) return fromElsewhere(said, world);
  if (/^[a-z]{2,}:/iu.test(said))
    throw new NotSaved(`${said} is no address that glop can use. It starts with https://`);
  const file = resolve(folder, said);
  const found = statSync(file, { throwIfNoEntry: false });
  if (found?.isDirectory() === true) return { folder: file };
  if (found?.isFile() !== true) throw new NotSaved(`There is no folder or ZIP ${file}`);
  return { zip: readFileSync(file), from: file, isElsewhere: false };
}
