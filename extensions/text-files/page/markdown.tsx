/** Shows Markdown, with the pictures, sounds and other files between its words. */
import type { ComponentProps } from 'react';
import { Markdown, type FileType } from '#page/for-extensions.ts';
import { readerOf, Written } from './reader.tsx';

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
