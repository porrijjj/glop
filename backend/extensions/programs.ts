/** Gets the programs that extensions need. All that name the same one share it. */
import { chmodSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { newId } from '#backend/files/ids.ts';
import { MADE } from '#backend/files/places.ts';
import { moveTo } from '#backend/files/saving.ts';
import { inWords, NotSaved } from '#backend/files/write.ts';
import { hashOf, type World } from './source.ts';
import { unpack } from './unpacked.ts';
import { filesIn } from './zip.ts';

const LARGEST = 200_000_000;

/** What people call each system, by the names Node has for it. */
const SYSTEMS = {
  'win32-x64': 'windows-x64',
  'win32-arm64': 'windows-arm64',
  'darwin-x64': 'mac-x64',
  'darwin-arm64': 'mac-arm64',
  'linux-x64': 'linux-x64',
  'linux-arm64': 'linux-arm64',
} as const;
const isKnown = (name: string): name is keyof typeof SYSTEMS => Object.hasOwn(SYSTEMS, name);

/** What an extension says about a program for this system. */
export function programIn({ name, programs }: InstalledExtension, called: string) {
  const program = programs[called];
  const here = `${process.platform}-${process.arch}`;
  const packed = isKnown(here) ? program?.[SYSTEMS[here]] : undefined;
  if (!program || !packed) throw new NotSaved(`${name} needs ${called}, and doesn't say where to get it for ${here}`);
  return { ...packed, version: program.version };
}

async function got(address: string, why: string, { get }: World): Promise<Buffer> {
  try {
    return await get(address, LARGEST);
  } catch (error) {
    throw new NotSaved(`${why}, which isn't here yet. ${error instanceof Error ? error.message : String(error)}`, {
      cause: error,
    });
  }
}

/** Gives the whole path of a program, and gets it first when it isn't here yet. */
export async function programFor(
  home: string,
  extension: InstalledExtension,
  called: string,
  world: World,
): Promise<string> {
  const { get: address, sha256, file, version } = programIn(extension, called);
  // Two extensions could call different files the same, so the fingerprint is in the name
  const folder = join(home, MADE, 'programs', `${called}-${version}-${sha256.slice(0, 12)}`);
  const program = join(folder, file);
  if (existsSync(program)) return program;
  world.tell(`Getting ${called} ${version} from ${address}`);
  const zip = await got(address, `${extension.name} needs ${called} ${version}`, world);
  if (hashOf(zip) !== sha256)
    throw new NotSaved(`${address} is not the ${called} that ${extension.name} needs, so nothing of it is used`);
  const draft = `${folder}.${newId()}`;
  try {
    inWords(home, () => {
      mkdirSync(join(home, MADE, 'programs'), { recursive: true });
      unpack(filesIn(zip), draft);
      if (!existsSync(join(draft, file))) throw new NotSaved(`There is no ${file} in ${address}`);
      chmodSync(join(draft, file), 0o755);
      if (existsSync(program)) return; // another glop was faster
      rmSync(folder, { recursive: true, force: true }); // which has lost it, or is not there
      moveTo(draft, folder);
    });
  } finally {
    rmSync(draft, { recursive: true, force: true }); // which is only there when nobody needed it
  }
  return program;
}
