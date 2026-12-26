/** What the viewer needs of the page, wherever it stands. */
import type { File } from '#calls/shapes/files.ts';
import { load } from '#page/data/load.ts';
import type { Shown } from './facts.tsx';
import { useFileFacts } from './file-facts.tsx';
import { useFileIcon } from './file-icon.ts';
import { Files } from './files.tsx';

const shelf = (files: readonly File[]) => <Files files={files} />;

export function useForViewer(shown: Shown) {
  const iconOf = useFileIcon();
  return { ...useFileFacts(shown), iconOf, load, shelf };
}
