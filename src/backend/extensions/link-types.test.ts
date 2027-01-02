import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { lastingOf } from '#backend/files/link-type.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { finding, wrongFiles } from './file-types.ts';
import { findExtensions, list } from './installed.ts';

let folder = '';
beforeEach(() => {
  folder = newProject();
});
afterEach(() => {
  remove(folder);
});

/** Installs an extension that knows the links which begin like this. Without `backend`, its file is missing. */
function bring(id: string, start: string, backend?: string) {
  const says = {
    format: 6,
    id,
    name: id,
    version: '1.0.0',
    about: 'Links.',
    needs: [{ id: 'glopper', version: '0.0.0' }],
  };
  const type = { id: 'video', name: 'Video', icon: 'play', addresses: [start], backend: 'video.mjs' };
  put(folder, `some/${id}/extension.json`, JSON.stringify({ ...says, link_types: [type] }));
  if (backend !== undefined) put(folder, `some/${id}/video.mjs`, `export default { ${backend} };`);
  return list.change(folder, (all) => [...all, { id, folder: join(folder, 'some', id) }]);
}
const lasting = (link: string) => lastingOf(finding(folder, [])().linkTypes, link);

test('an extension knows which address always means the same, and one that stumbles changes none', async () => {
  const link = 'https://video.example/a?list=new';
  await bring('plain', 'https://video.example/', "lasting: ({ address }) => address.split('?')[0]");
  expect(lasting(link)).toBe('https://video.example/a');
  expect(lasting('https://video.example.com/a?b')).toBe('https://video.example.com/a?b');
  await bring('wrong', 'https://video.example/a', "lasting: () => 'nowhere'");
  expect(lasting(link)).toBe(link);
  await bring('gone', 'https://gone.example/');
  expect(wrongFiles(folder, []).get('gone')?.join()).toContain('Link type video');
  await bring('open', 'https://video.example', 'lasting: () => undefined');
  expect(
    findExtensions(folder)()
      .find(({ id }) => id === 'open')
      ?.problems.join(),
  ).toContain('as a browser shows it');
});
