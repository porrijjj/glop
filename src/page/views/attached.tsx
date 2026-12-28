/** The files that somebody adds to what they write, as a box shows them. */
import type { Cover as File } from '#calls/shapes/files.ts';
import { path, url, type ProjectId } from '#calls/shapes/ids.ts';
import { unsentAt } from '#page/data/adding.ts';
import { useAdded, type Added } from '#page/data/drafts.ts';
import { useProject } from '#page/data/project.ts';
import type { Attached } from '#page/pieces/attached.tsx';
import { Thumb } from '#page/pieces/thumb.tsx';
import { Cover } from './cover.tsx';

/** No record has it yet, so Glopper keeps no small picture of it. */
const asFile = (project: ProjectId, { id, name, bytes, type }: Added): File => ({
  path: path.parse(`unsent/${id}`),
  name,
  type,
  url: unsentAt(project, { id, name }),
  preview: null,
  previewAt: url.parse(`#${id}`),
  bytes,
});

export function useAttached(place: string): Attached {
  const { id: project } = useProject();
  const { files, coming, add, takeOut } = useAdded(place);
  return {
    files: [
      ...files.map((file) => ({
        id: file.id,
        name: file.name,
        shows:
          file.type === null ? (
            <Thumb place="tile" icon="file" preview={null} />
          ) : (
            <Cover file={asFile(project, file)} place="tile" />
          ),
      })),
      ...coming,
    ],
    onAdd: add,
    onRemove: takeOut,
  };
}
