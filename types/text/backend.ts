/** Texts without formatting, such as lists and settings. */
import type { FileType } from '#backend/files/file-type.ts';

export default {
  name: 'Text',
  icon: 'text',
  endings: { '.txt': {}, '.json': {}, '.csv': {} },
  cover: false,
  version: 1,
  measure: () => ({}),
} satisfies Omit<FileType, 'id'>;
