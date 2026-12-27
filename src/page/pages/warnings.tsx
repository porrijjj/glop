/** What is wrong on this computer or in the project, behind a button beside the name of the page. */
import { useId } from 'react';
import { useNotices } from '#page/data/projects.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entries, Line } from '#page/pieces/entry.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { useFailures } from '#page/viewer/failures.ts';

/** All that is wrong: on this computer, in the project that is open, and with what draws it. */
export const Warnings = ({ inProject }: { inProject: readonly string[] }) => (
  <WarningsButton warnings={[...useNotices(), ...inProject, ...useFailures()]} />
);

/** Only there while something is wrong. It never opens by itself. */
export function WarningsButton({ warnings }: { warnings: readonly string[] }) {
  const id = useId();
  const panel = useOpen();
  if (warnings.length === 0) return null;
  const kind = warnings.length === 1 ? 'warning' : 'warnings';
  const label = `${warnings.length} ${kind}`;
  return (
    <span className="flex flex-none text-amber">
      <Button look="plain" icon="warning" label={label} opens={{ id, kind: 'dialog', open: panel.open }}>
        {warnings.length}
        <span className="sr-only"> {kind}</span>
      </Button>
      <Panel id={id} label={label} kind="dialog" {...panel}>
        <div className="w-glance max-w-full p-2">
          <Entries>
            {warnings.map((warning) => (
              <Line key={warning}>
                <span className="wrap-anywhere whitespace-pre-line">{warning}</span>
              </Line>
            ))}
          </Entries>
        </div>
      </Panel>
    </span>
  );
}
