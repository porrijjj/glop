/**
 * The Node that runs an installed glopper: its command, its server and its tools. Only the window runs in Electron,
 * since a program made with that loses what it prints in some terminals and doesn't hear Ctrl+C.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The one that Electron brings, which we also develop on. */
const VERSION = '24.24.0';
const NAME = `node-v${VERSION}-win-x64`;
/** As https://nodejs.org/dist says it in the SHASUMS256.txt of this version. */
const SHA256 = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc';
const kept = join(import.meta.dirname, '../node_modules/.cache/glopper');

async function download(): Promise<Buffer> {
  const response = await fetch(`https://nodejs.org/dist/v${VERSION}/${NAME}.zip`);
  if (!response.ok) throw new Error(`Could not download ${NAME}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** Puts `node.exe` and its `LICENSE` into a folder. The first time it downloads them. */
export async function putNode(folder: string): Promise<void> {
  const zip = join(kept, `${NAME}.zip`);
  const content = existsSync(zip) ? readFileSync(zip) : await download();
  if (createHash('sha256').update(content).digest('hex') !== SHA256)
    throw new Error(`${NAME}.zip is not the one that its makers published`);
  mkdirSync(kept, { recursive: true });
  writeFileSync(zip, content);
  // The one of Windows, since others can't read this kind of file
  const tar = join(process.env['SystemRoot'] ?? '', 'System32/tar.exe');
  const words = ['-xf', zip, '-C', folder, '--strip-components', '1', `${NAME}/node.exe`, `${NAME}/LICENSE`];
  const { status, stderr } = spawnSync(tar, words, { encoding: 'utf8' });
  if (status !== 0) throw new Error(`Could not unpack ${NAME}: ${stderr}`);
}

/** For electron-builder, once it has put Electron into the folder of the app and before it takes away that this one runs as Node. */
export default function check({ appOutDir }: { readonly appOutDir: string }): void {
  const { stdout } = spawnSync(join(appOutDir, 'glopper.exe'), ['-p', 'process.versions.node'], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    encoding: 'utf8',
  });
  const its = stdout.trim();
  if (its !== VERSION) throw new Error(`Electron brings Node ${its} and glopper ${VERSION}, so update scripts/node.ts`);
}
