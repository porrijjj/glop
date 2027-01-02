/** Types of files that name others, for tests. */
import type { FileType } from './file-type.ts';

/** Each line of one is a file it needs. */
export const list: FileType = {
  id: 'cakes/list',
  name: 'List',
  icon: 'text',
  endings: { '.list': {} },
  cover: false,
  extension: 'cakes',
  version: '1',
  drawing: '',
  missing: [],
  folder: () => '/made-up/cakes',
  code: () => ({ measure: ({ size, read }) => ({ names: read(0, size).toString().split(' ') }) }),
};
/** Each line of one is a file it loads once it runs. */
export const page: FileType = {
  ...list,
  id: 'cakes/page',
  endings: { '.html': {} },
  code: () => ({ measure: ({ size, read }) => ({ loads: read(0, size).toString().split(' ') }) }),
};
