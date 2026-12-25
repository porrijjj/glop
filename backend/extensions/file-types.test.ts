import { join } from 'node:path';
import { afterEach, assert, beforeEach, expect, test } from 'vitest';
import { typeOf } from '#backend/files/file-type.ts';
import { lacking } from '#backend/files/needed.ts';
import { newProject, put, remove } from '#backend/files/sample.ts';
import { type Content, measureWith } from '#backend/files/type-code.ts';
import { extensionsIn, finding } from './file-types.ts';

const OWN = join(import.meta.dirname, '../../extensions');
/** What an extension says that knows levels. */
const LEVELS = {
  id: 'levels',
  name: 'Levels',
  version: '1.0.0',
  about: 'Shows levels.',
  needs: [{ id: 'glop', version: '0.0.0' }],
  file_types: [
    { id: 'level', name: 'Level', icon: 'grid', endings: { '.level.json': {} }, cover: true, backend: 'level.mjs' },
  ],
};
const MEASURES = 'export default { measure: (file) => JSON.parse(file.read(0, file.size).toString()) };';

let folder = '';
beforeEach(() => {
  folder = newProject();
});
afterEach(() => {
  remove(folder);
});

/** Those of these extensions, for somebody who has installed none. */
const typesIn = (...folders: string[]) => finding(folder, folders.flatMap(extensionsIn))().types;

const contentOf = (text: string): Content => {
  const all = Buffer.from(text);
  return { size: all.length, read: (from, length) => all.subarray(from, from + length) };
};

test('an extension brings a type of file, which decides nothing', () => {
  put(folder, 'some/levels/extension.json', JSON.stringify(LEVELS));
  put(folder, 'some/levels/level.mjs', MEASURES);
  const types = typesIn(join(folder, 'some'), OWN);
  const level = typeOf(types, 'maps/Harbor.LEVEL.json');
  expect(typeOf(types, 'maps/harbor.json')?.id).toBe('text');
  expect(typeOf(types, 'maps/notes.xyz')).toBeUndefined();
  const code = level?.code();
  assert(typeof code === 'object');
  const tiles = '{ "width": 8, "height": 4, "more": { "tiles": 32 } }';
  expect(measureWith(code, contentOf(tiles))?.more).toEqual({ tiles: 32 });
  expect(measureWith(code, contentOf(''))).toBeUndefined();
  expect(() => measureWith(code, contentOf('{ "status": "done" }'))).toThrow('status');
});

/** The first two pieces of a model, which say how long it is and what is in it. */
function glb(says: object): Buffer {
  const inside = Buffer.from(JSON.stringify(says));
  const head = Buffer.alloc(20);
  head.write('glTF');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(head.length + inside.length, 8);
  head.writeUInt32LE(inside.length, 12);
  head.write('JSON', 16);
  return Buffer.concat([head, inside]);
}

test('a model can only be handed in with every texture it names', () => {
  const images = [{ uri: 'dark%20wood.png' }, { uri: 'data:image/png;base64,' }, { bufferView: 0 }];
  put(folder, 'lamp.glb', glb({ images, buffers: [{ byteLength: 4 }] }));
  put(folder, 'dark wood.png', 'a picture');
  const types = typesIn(OWN);
  expect(lacking(types, folder, ['lamp.glb'])).toEqual(['lamp.glb needs dark wood.png, so hand that in with it']);
  expect(lacking(types, folder, ['lamp.glb', 'dark wood.png'])).toEqual([]);
});
