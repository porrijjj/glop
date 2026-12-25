/** Shows texts as they are written. */
import type { FileType } from '#page/for-extensions.ts';
import { readerOf } from './reader.tsx';

export default readerOf(({ text, small = false }) => (
  <pre className={`text-plain ${small ? 'text-small' : ''}`}>{text}</pre>
)) satisfies FileType;
