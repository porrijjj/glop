import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assert, expect, test } from 'vitest';
import { measure, typeOf, type Content } from '#backend/files/file-type.ts';
import { lacking } from '#backend/files/needed.ts';
import { findFileTypes, OWN } from './file-types.ts';

/** A type of an extension, whose file says how many tiles a level has. */
const LEVEL = `export default {
  name: 'Level', icon: 'grid', endings: { '.level.json': {} }, cover: true, version: 1,
  measure: (file) => JSON.parse(file.read(0, file.size).toString()),
  spot: ({ tile }) => 'tile ' + tile.join(', '),
};`;

const contentOf = (text: string): Content => {
  const all = Buffer.from(text);
  return { size: all.length, read: (from, length) => all.subarray(from, from + length) };
};

test('a type is one folder, which no list names, and it decides nothing', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'file-types-'));
  try {
    mkdirSync(join(folder, 'level'));
    writeFileSync(join(folder, 'level/backend.ts'), LEVEL);
    const types = [...(await findFileTypes(folder)), ...(await findFileTypes(OWN))];
    const level = typeOf(types, 'maps/Harbor.LEVEL.json');
    assert(level?.id === 'level');
    expect(typeOf(types, 'maps/harbor.png')?.id).toBe('image');
    expect(typeOf(types, 'maps/notes.xyz')).toBeUndefined();
    expect(measure(level, contentOf('{ "width": 8, "height": 4, "more": { "tiles": 32 } }'))?.more).toEqual({
      tiles: 32,
    });
    expect(measure(level, contentOf(''))).toBeUndefined();
    expect(() => measure(level, contentOf('{ "status": "done" }'))).toThrow('status');
    expect(level.spot?.({ tile: [3, 4] })).toBe('tile 3, 4');
  } finally {
    rmSync(folder, { recursive: true });
  }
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

test('a model can only be handed in with every texture it names', async () => {
  const root = mkdtempSync(join(tmpdir(), 'glop-'));
  try {
    const images = [{ uri: 'dark%20wood.png' }, { uri: 'data:image/png;base64,' }, { bufferView: 0 }];
    writeFileSync(join(root, 'lamp.glb'), glb({ images, buffers: [{ byteLength: 4 }] }));
    writeFileSync(join(root, 'dark wood.png'), 'a picture');
    const types = await findFileTypes(OWN);
    expect(lacking(types, root, ['lamp.glb'])).toEqual(['lamp.glb needs dark wood.png, so hand that in with it']);
    expect(lacking(types, root, ['lamp.glb', 'dark wood.png'])).toEqual([]);
  } finally {
    rmSync(root, { recursive: true });
  }
});
