/** What stands above an open file: its name, or those of the two that are compared, which each have theirs over their corner. */
import type { ComponentProps } from 'react';
import { FileName } from './file-name.tsx';
import type { Files } from './sides.ts';

export const FileTitle = ({ files, kept }: { files: Files; kept: ComponentProps<typeof FileName>['kept'] }) =>
  files.length === 1 ? (
    <FileName file={files[0]} kept={kept} />
  ) : (
    <span className="block text-2 font-2">{files.map(({ name }) => name).join(' vs ')}</span>
  );
