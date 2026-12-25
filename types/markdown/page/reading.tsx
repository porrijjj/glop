import type { FileType } from '#page/pieces/file-type.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import { readerOf } from '#types/text/page/reader.tsx';

const nothing = () => false;
/** Where nobody asks for its files, it leaves them out. */
const NONE = { file: nothing, files: nothing };

export default readerOf(({ text, within = NONE }) => <Markdown wide text={text} {...within} />) satisfies FileType;
