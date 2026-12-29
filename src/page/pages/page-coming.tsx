/** The shape of the page while Glopper reads the project, so the window is never empty. */
import type { ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { Skeleton, SkeletonBox, SkeletonLine } from '#page/pieces/skeleton.tsx';
import { ViewComing } from '#page/views/view-coming.tsx';
import { SettingsAlone } from './settings.tsx';

interface Props {
  id: ProjectId;
  name: string;
  /** How far Glopper is, from 0 to 1, when that takes long. */
  read: number | undefined;
}

export const ProjectComing = ({ id, name, read }: Props) => (
  <>
    <PageComing
      says={
        read !== undefined && (
          <>
            <span className="truncate">Loading {name}</span>… {Math.floor(read * 100)}%
          </>
        )
      }
    />
    <SettingsAlone project={id} />
  </>
);

/** What is under the header. */
const PageComing = ({ says }: { says?: ReactNode }) => (
  <>
    <div className="flex h-control-3 flex-none items-center border-b border-line px-side text-2">
      <Skeleton silent>
        <div className="flex gap-4">
          {['open', 'completed', 'activity'].map((tab) => (
            <span key={tab} className="w-share">
              <SkeletonLine length="whole" />
            </span>
          ))}
        </div>
      </Skeleton>
    </div>
    <main className="flex min-h-0 flex-1 flex-col">
      <ViewComing view={undefined} says={says} />
    </main>
  </>
);

/** All of it, before Glopper has said which projects there are and who you are. */
export const WindowComing = () => (
  <>
    <header className="window-bar flex flex-none items-center py-1 text-2">
      <Skeleton silent>
        <div className="flex h-control-2 items-center gap-4">
          <SkeletonBox size="size-face" />
          <span className="w-share">
            <SkeletonLine length="whole" />
          </span>
        </div>
      </Skeleton>
    </header>
    <PageComing />
  </>
);
