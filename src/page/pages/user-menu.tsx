/** Who you are on this computer, and how to change that or be somebody else. */
import { useId } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import type { User } from '#calls/shapes/records.ts';
import { usePeople } from '#page/data/you.ts';
import { Button } from '#page/pieces/button.tsx';
import { Face } from '#page/pieces/face.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { Says } from '#page/pieces/says.tsx';
import { SkeletonLine, SkeletonBox, Skeleton } from '#page/pieces/skeleton.tsx';
import { UserForm } from './user-form.tsx';

const LABEL = 'User';

interface Props {
  you: User;
  /** The one that is open, where a change shows at once. */
  project: ProjectId | undefined;
}

export function UserMenu({ you, project }: Props) {
  const id = useId();
  const panel = useOpen();
  return (
    <span className="-mx-hair flex flex-none">
      <Button
        look="plain"
        face={you.face}
        label={`${LABEL}, ${you.name}`}
        opens={{ id, kind: 'dialog', open: panel.open }}
      />
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        <You
          you={you}
          project={project}
          close={() => document.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.hidePopover()}
        />
      </Panel>
    </span>
  );
}

function You({ you, project, close }: Props & { close: () => void }) {
  const title = useId();
  const { data, error } = usePeople();
  if (error) return <Says>{error.message}</Says>;
  return (
    <div className="p-2">
      <div className="w-glance max-w-full">
        {data ? (
          <UserForm
            labelledBy={title}
            people={data.people.filter((one) => one.id !== you.id)}
            ways={[
              { id: 'own', name: 'Edit', go: 'Save' },
              { id: 'known', name: 'Switch user', go: 'Switch' },
            ]}
            known={{ you, project }}
            onDone={close}
          >
            <Own you={you} id={title} />
          </UserForm>
        ) : (
          <div className="grid gap-4">
            <Own you={you} />
            <FormComing />
          </div>
        )}
      </div>
    </div>
  );
}

const Own = ({ you: { name, face }, id }: { you: User; id?: string }) => (
  <p id={id} className="flex items-center gap-2 font-2">
    <Face face={face} alone />
    <span className="truncate">{name}</span>
  </p>
);

const FormComing = () => (
  <Skeleton>
    <div className="grid gap-4">
      <SkeletonBox size="h-control-2 w-menu" />
      <div className="grid gap-1">
        <SkeletonLine length="short" />
        <SkeletonBox size="h-control-2 w-full" />
        <SkeletonLine length="whole" />
        <SkeletonLine length="long" />
      </div>
      <div className="grid gap-1">
        <SkeletonLine length="short" />
        <SkeletonBox size="h-control-2 w-full" />
      </div>
      <span className="justify-self-end">
        <SkeletonBox size="h-control-2 w-share" />
      </span>
    </div>
  </Skeleton>
);
