/** What stands above an open file: its name, or those of the two that are compared, which each have theirs over their corner. */
import type { ComponentProps } from 'react';
import { FileName } from './file-name.tsx';
import { sayFiles, type Files } from './sides.ts';

interface Props {
  files: Files;
  kept: ComponentProps<typeof FileName>['kept'];
  /** Stands in for the name of the file. */
  title?: string | undefined;
  /** Which one it is of several. */
  count?: string | undefined;
}

export function FileTitle({ files, kept, title, count }: Props) {
  if (files.length === 1)
    return <FileName file={title === undefined ? files[0] : { name: title }} kept={kept} count={count} />;
  const both = sayFiles(files);
  return title === undefined ? (
    <span className="block text-2 font-2">{both}</span>
  ) : (
    <span className="flex items-baseline gap-2 text-2">
      <span className="font-2">{title}</span>
      <span className="text-soft">{both}</span>
    </span>
  );
}
