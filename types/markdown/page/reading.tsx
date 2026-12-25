import type { ComponentProps } from 'react';
import type { FileType } from '#page/pieces/file-type.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import { readerOf, Written } from '#types/text/page/reader.tsx';

const nothing = () => false;
/** Where nobody asks for its files, it leaves them out. */
const NONE = { file: nothing, files: nothing };

const Words = ({ text, within = NONE }: Pick<ComponentProps<Parameters<typeof readerOf>[0]>, 'text' | 'within'>) => (
  <Markdown wide text={text} {...within} />
);

export default {
  ...readerOf(Words),
  Document: (props) => <Written {...props} Shown={Words} />,
} satisfies FileType;
