import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { findExtensions } from '#backend/calls/installed.ts';
import { bakery, EXTENSION, INSTALLED, newProject, remove, zipOf } from '#backend/calls/sample.ts';
import { command } from '#ways/command.ts';

const REPO = 'https://github.com/bakers/pies';
const [OLD, NEW] = ['a'.repeat(40), 'b'.repeat(40)];

test('one in an older format says how to get a newer one, also when the project only knows the old one', async () => {
  const [{ root, end }, home] = [bakery(), newProject()];
  onTestFinished(() => {
    end();
    remove(home);
  });
  const web = new Map<string, Buffer>();
  const terminal = {
    folder: root,
    home,
    env: {},
    input: () => '',
    tell: () => {},
    get: (address: string) =>
      Promise.resolve(Buffer.concat([...web].filter(([at]) => at === address).map(([, file]) => file))),
    run: () => Promise.resolve(0),
    watch: () => Promise.reject(new Error('Not here')),
    programs: { page: '', start: () => Promise.resolve(), browse: () => Promise.resolve(false) },
    guides: '',
    own: [],
  };
  const finds = () => ({ ...INSTALLED(), extensions: findExtensions(home)(), types: [] });
  const run = async (...argv: string[]) => (await command(argv, terminal, finds)).text;
  const release = (version: string, commit: string, other: object = {}) => {
    const says = JSON.stringify({ ...EXTENSION, id: 'pies', name: 'Pies', version, ...other });
    web.set(`${REPO}.git/info/refs?service=git-upload-pack`, Buffer.from(`003f${commit} refs/tags/v${version}\n0000`));
    web.set(`${REPO}/archive/${commit}.zip`, zipOf({ 'extension.json': says, 'mixer.py': '' }));
    return says;
  };
  const project = () => readFileSync(join(root, 'glopper/project.json'), 'utf8');

  release('1.0.0', OLD);
  await run('install', REPO);
  // Glopper is updated, and then knows only a newer format than that of this one
  const older = release('1.0.0', OLD, { format: 1 });
  findExtensions(home)().forEach(({ folder }) => {
    writeFileSync(join(folder, 'extension.json'), older);
  });
  const way = `Run glopper install ${REPO} to get the newest version.`;
  expect(await run('project')).toContain(`Extension Pies uses an older format. ${way}`);
  const before = project();
  expect(await run('install')).toContain(way);
  expect(await run('install', REPO)).toContain('There is no newer version yet.');
  expect(project()).toBe(before);

  release('1.1.0', NEW);
  expect(await run('install', REPO)).toContain('Installed Pies 1.1.0');
  expect(project()).toContain(`${REPO}/tree/${NEW}`);
});
