/** Who you are on this computer, and how to change that or be somebody else. */
import { useId } from 'react';
import { useProject } from '#page/data/project.ts';
import { usePeople } from '#page/data/you.ts';
import { Button } from '#page/pieces/button.tsx';
import { Face } from '#page/pieces/face.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { Says } from '#page/pieces/says.tsx';
import { UserForm } from './user-form.tsx';

const LABEL = 'Your user';

export function UserMenu() {
  const { you } = useProject();
  const id = useId();
  const panel = useOpen();
  return (
    <span className="-mx-hair">
      <Button
        look="plain"
        face={you.face}
        label={`${LABEL}, ${you.name}`}
        opens={{ id, kind: 'dialog', open: panel.open }}
      />
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        <You close={() => document.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.hidePopover()} />
      </Panel>
    </span>
  );
}

function You({ close }: { close: () => void }) {
  const { id: project, you } = useProject();
  const title = useId();
  const { data, error } = usePeople();
  if (error) return <Says>{error.message}</Says>;
  if (!data) return null;
  return (
    <div className="p-2">
      <div className="w-glance max-w-full">
        <UserForm
          labelledBy={title}
          people={data.people.filter((one) => one.id !== you.id)}
          ways={[
            { id: 'own', name: 'Edit', go: 'Save' },
            { id: 'known', name: 'Existing user', go: 'Switch' },
          ]}
          known={{ you, project }}
          onDone={close}
        >
          <p id={title} className="flex items-center gap-2 font-2">
            <Face face={you.face} alone />
            <span className="truncate">{you.name}</span>
          </p>
        </UserForm>
      </div>
    </div>
  );
}
