/** The texts in the examples. */
import harbor from '#extensions/look-dev/page/files/harbor.html?url&no-inline';
import notes from '#extensions/look-dev/page/files/notes.md?url&no-inline';
import sizes from '#extensions/look-dev/page/files/sizes.txt?url&no-inline';
import stackPy from '#extensions/look-dev/page/files/stack.py?url&no-inline';
import stackJson from '#extensions/look-dev/page/files/stack.json?url&no-inline';
import planks from '#extensions/look-dev/page/files/planks.csv?url&no-inline';
import { fileOf } from './file-of.ts';
import { PICTURES } from './pictures.ts';

export const DOCUMENTS = {
  notes: fileOf({
    path: 'sketch/lantern-notes.md',
    type: 'markdown',
    url: notes,
    bytes: 318,
    shows: { 'colors.webp': PICTURES.colors },
  }),
  sizes: fileOf({ path: 'sketch/sizes.txt', type: 'text', url: sizes, bytes: 92 }),
  stackPy: fileOf({ path: 'sketch/stack.py', type: 'code', url: stackPy, bytes: 847 }),
  harbor: fileOf({
    path: 'sketch/harbor.html',
    name: 'Harbor level',
    title: 'Harbor level',
    type: 'html',
    url: harbor,
    preview: PICTURES.boat.preview,
    bytes: 275,
  }),
  stackJson: fileOf({ path: 'sketch/stack.json', type: 'json', url: stackJson, bytes: 303 }),
  planks: fileOf({ path: 'sketch/planks.csv', type: 'table', url: planks, bytes: 235 }),
};
