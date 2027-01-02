/** One project, and what it says until that is there. */
import { useMemo, type ComponentProps } from 'react';
import { EarlyContext, ProjectContext } from '#page/data/project.ts';
import { BroughtIcons } from '#page/pieces/icon.tsx';
import { LostAlone } from './alone.tsx';
import { Frame } from './frame.tsx';
import { useLoading } from './loading.ts';
import { ProjectComing } from './page-coming.tsx';
import { ProjectHeader } from './project-header.tsx';
import { SettingsOver } from './settings.tsx';
import { Start } from './start.tsx';

type Props = Omit<ComponentProps<typeof ProjectHeader>, 'setup'>;

const NO_ICONS = {};

export function Project({ id, name, you }: Props) {
  const { setup, stopped, read, why, isLooking, isLost } = useLoading(id, name);
  const project = useMemo(() => setup && { id, setup, you }, [id, setup, you]);
  const frame = useMemo(() => <Frame stopped={stopped} />, [stopped]); // or all of it is drawn again with each percent
  if (!project && isLost) return <LostAlone />;
  // The app begins with the last project, so there has to be a way to the others from here
  if (!project && why !== undefined) return <Start you={you}>{why}</Start>;
  return (
    <BroughtIcons value={setup?.icons ?? NO_ICONS}>
      <ProjectContext value={project ?? null}>
        <ProjectHeader {...{ id, name, you, setup }} />
        {project ? <EarlyContext value={isLooking}>{frame}</EarlyContext> : <ProjectComing {...{ name, read }} />}
        <SettingsOver project={id} />
      </ProjectContext>
    </BroughtIcons>
  );
}
