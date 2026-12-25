/** Anything on another website that can only be seen there. */
import type { FileType } from '#backend/files/file-type.ts';

export default {
  name: 'Web page',
  icon: 'globe',
  endings: {},
  websites: { '': () => ({}) },
  cover: false,
  version: 1,
  measure: () => ({}),
} satisfies Omit<FileType, 'id'>;
