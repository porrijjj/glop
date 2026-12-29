/** A file from the click on. Until Glopper has answered about it, its place has as much as is known by then, and one ring. */
import type { ComponentProps } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { useLost } from '#page/data/connection.ts';
import { LoadingPlace } from '#page/pieces/loading.tsx';
import { Says } from '#page/pieces/says.tsx';
import { Waiting } from '#page/viewer/file-place.tsx';
import { useFileIcon } from '#page/views/file-icon.ts';
import { FileIn } from './file-in.tsx';
import { LOST } from './no-answer.tsx';

interface Props extends Omit<ComponentProps<typeof FileIn>, 'known'> {
  known: ComponentProps<typeof FileIn>['known'] | undefined;
  /** What is known of it already. */
  file?: File;
}

export const FileSoon = ({ known, file, ...props }: Props) => (
  <LoadingPlace>{known ? <FileIn {...props} known={known} /> : <Coming file={file} />}</LoadingPlace>
);

function Coming({ file }: { file: File | undefined }) {
  const iconOf = useFileIcon();
  if (useLost()) return <Says>{LOST}</Says>;
  return (
    <div className="file-room grid min-h-0 flex-1 bg-sunk">
      <Waiting file={file} icon={file ? iconOf(file) : 'file'} />
    </div>
  );
}
