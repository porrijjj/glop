/** Where the open project is on this computer. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useComputer } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entries, Entry, EntryComing } from '#page/pieces/entry.tsx';
import { Failed } from '#page/pieces/notice.tsx';
import { Section } from '#page/pieces/section.tsx';
import { Skeleton } from '#page/pieces/skeleton.tsx';

export function Folders({ project }: { project: ProjectId }) {
  const { data, error } = useComputer();
  const own = data?.projects.find(({ id }) => id === project);
  return (
    <Section title="Project folder" first>
      <Failed why={error?.message} />
      {!data && !error && (
        <Skeleton>
          <Entries>
            <EntryComing />
          </Entries>
        </Skeleton>
      )}
      {own && (
        <Entries>
          <Entry name={own.name} quiet={own.folder}>
            <ShowFolder project={project} />
          </Entry>
        </Entries>
      )}
    </Section>
  );
}

/** A browser can't show a folder of this computer. */
function ShowFolder({ project }: { project: ProjectId }) {
  const { glopper: app } = window;
  if (!app) return null;
  const at = `/files/${encodeURIComponent(project)}`;
  return <Button look="plain" icon="folder" label="Show in folder" onClick={() => void app.showInFolder(at)} />;
}
