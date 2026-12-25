/** Shows texts as they are written. */
import type { FileType } from '#page/pieces/file-type.ts';
import { readerOf } from './page/reader.tsx';

export default readerOf(({ text, small = false }) => (
  <pre className={`font-mono wrap-anywhere whitespace-pre-wrap ${small ? 'text-1' : 'text-2'}`}>{text}</pre>
)) satisfies FileType;
