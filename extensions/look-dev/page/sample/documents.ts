/** The texts in the examples. */
import notes from '#example/game/assets/props/lantern/sketch/notes.md?url&no-inline';
import sizes from '#example/game/assets/props/barrel-stack/sketch/sizes.txt?url&no-inline';
import stackPy from '#example/game/assets/props/barrel-stack/sketch/stack.py?url&no-inline';
import stackJson from '#example/game/assets/props/barrel-stack/sketch/stack.json?url&no-inline';
import planks from '#example/game/assets/props/barrel-stack/sketch/planks.csv?url&no-inline';
import { fileOf } from './file-of.ts';
import { PICTURES } from './pictures.ts';

export const DOCUMENTS = {
  notes: fileOf({
    path: 'sketch/lantern-notes.md',
    type: 'markdown',
    url: notes,
    bytes: 366,
    shows: { 'lantern.png': PICTURES.lantern, 'colours.png': PICTURES.lanternColors },
  }),
  sizes: fileOf({ path: 'sketch/sizes.txt', type: 'text', url: sizes, bytes: 92 }),
  stackPy: fileOf({ path: 'sketch/stack.py', type: 'code', url: stackPy, bytes: 847 }),
  stackJson: fileOf({ path: 'sketch/stack.json', type: 'json', url: stackJson, bytes: 392 }),
  planks: fileOf({ path: 'sketch/planks.csv', type: 'table', url: planks, bytes: 235 }),
};
