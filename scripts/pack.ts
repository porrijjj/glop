/** Packs Glopper with Electron, as the app in a folder or as one file that installs it. So far only for Windows. */
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { InlineConfig } from 'vite';
import about from '#package.json' with { type: 'json' };
import { BESIDE, fill, ICON } from './beside.ts';
import { buildAll } from './build-all.ts';
import { APP, madeFrom } from './made.ts';

const top = join(import.meta.dirname, '..');
const dist = join(top, 'dist');
const files = join(dist, 'app-files');

const part = (file: string, format: 'es' | 'cjs', name: string, from?: string): InlineConfig => ({
  configFile: false,
  root: join(top, 'src/app'),
  publicDir: false,
  ssr: { noExternal: true, external: ['electron'] },
  ...madeFrom(from),
  build: {
    ssr: file,
    target: 'node24',
    outDir: join(files, 'window'),
    emptyOutDir: false,
    rolldownOptions: { output: { format, entryFileNames: name, codeSplitting: false } },
  },
});

/** For electron-builder. */
const configFor = (output: string) => ({
  appId: APP,
  productName: 'Glopper',
  electronVersion: about.devDependencies.electron,
  // Those of its package, which npm checks by package-lock.json. Otherwise it would ask for them where it gets the file
  electronDownload: {
    checksums: JSON.parse(
      readFileSync(fileURLToPath(import.meta.resolve('electron/checksums.json')), 'utf8'),
    ) as object,
  },
  directories: { output, buildResources: BESIDE },
  electronLanguages: ['en-US'], // as all of Glopper is
  asar: false, // plain Node reads these files too
  npmRebuild: false, // it has no packages
  afterPack: fileURLToPath(import.meta.resolve('./node.ts')),
  artifactBuildStarted: fileURLToPath(import.meta.resolve('./whole.ts')),
  publish: { provider: 'github', owner: 'porrijjj', repo: 'glopper' }, // where an installed one looks for updates
  electronFuses: { runAsNode: false }, // or it could start without a window when an agent in another such app starts it
  win: {
    icon: join(BESIDE, ICON),
    executableName: 'glopper', // as the command, since people type that
    extraFiles: [
      { from: join(BESIDE, 'glopper.exe'), to: 'bin/glopper.exe' },
      { from: join(BESIDE, 'LICENSE'), to: 'LICENSE.node.txt' },
    ],
    // Not in `bin`, which is on the PATH, or it would take the place of a Node that somebody has
    extraResources: ['node.exe', 'on-path.exe', 'updating.exe'].map((one) => ({ from: join(BESIDE, one), to: one })),
  },
  nsis: {
    artifactName: 'install-glopper.exe',
    include: join(top, 'src/app/installer.nsh'), // which also makes the shortcuts, for whoever wants them
    createStartMenuShortcut: false,
    createDesktopShortcut: false,
    uninstallDisplayName: 'Glopper',
    installerLanguages: ['en_US'],
    packElevateHelper: false, // it never needs more rights
    differentialPackage: false, // an update is downloaded whole
    preCompressedFileExtensions: [], // or it would bring videos beside the archive, and `installer.nsh` only unpacks that
  },
});

/** Gives where it is. `from` is the commit, only for one that gets installed. */
export async function pack(as: 'app' | 'installer', from?: string): Promise<string> {
  if (process.platform !== 'win32') throw new Error('So far the app can only be made on Windows');
  for (const one of [files, BESIDE]) rmSync(one, { recursive: true, force: true });
  await buildAll(from, [part('main.ts', 'es', 'main.mjs', from), part('preload.ts', 'cjs', 'preload.cjs', from)]);
  for (const one of ['command', 'extensions', 'page', 'THIRD-PARTY-NOTICES.txt'])
    cpSync(join(dist, one), join(files, one), { recursive: true });
  cpSync(join(top, 'LICENSE'), join(files, 'LICENSE'));
  writeFileSync(
    join(files, 'package.json'),
    JSON.stringify({
      name: 'glopper',
      version: about.version,
      description: 'Glopper',
      author: 'Glopper', // or it says who made Electron
      main: 'window/main.mjs',
    }),
  );
  await fill(from);
  const output = join(dist, as);
  rmSync(output, { recursive: true, force: true });
  const says = join(BESIDE, 'config.json');
  writeFileSync(says, JSON.stringify(configFor(output)));
  const builder = fileURLToPath(import.meta.resolve('electron-builder/cli.js'));
  const target = as === 'app' ? 'dir' : 'nsis';
  const before = ['--import', import.meta.resolve('./installer-parts.ts')];
  const words = [...before, builder, '--win', target, '--publish', 'never', '--projectDir', files, '--config', says];
  const { status } = spawnSync(process.execPath, words, { stdio: 'inherit' });
  if (status !== 0) throw new Error('electron-builder failed');
  for (const one of [files, BESIDE]) rmSync(one, { recursive: true });
  return join(output, as === 'app' ? 'win-unpacked' : 'install-glopper.exe');
}
