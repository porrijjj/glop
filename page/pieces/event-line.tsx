/** The line that ends every event, comment and review, and what else is known about it. */
import { useId, type ComponentProps } from 'react';
import { Button } from './button.tsx';
import { QuietLine, type Fact } from './facts.tsx';
import { Pairs } from './named-facts.tsx';
import { Panel, useOpen } from './panel.tsx';
import { Time } from './time.tsx';

type Info = ComponentProps<typeof Pairs>['facts'];

export interface EventLineProps {
  facts?: readonly Fact[];
  at: string;
  how?: ComponentProps<typeof Time>['how'];
  /** Ready to show, such as how somebody sent it. */
  note?: string;
  /** Everything else that is known, behind a button. */
  info?: Info;
}

export function EventLine({ facts = NONE, at, how, note, info }: EventLineProps) {
  const time = <Time at={at} {...(how && { how })} />;
  const words =
    note === undefined
      ? [{ id: 'at', value: time }]
      : [
          { id: 'at', value: time },
          { id: 'note', value: note },
        ];
  return <QuietLine facts={[...facts, ...words]} end={info && info.length > 0 && <EventInfo facts={info} />} />;
}
const NONE: readonly Fact[] = [];

function EventInfo({ facts }: { facts: Info }) {
  const id = useId();
  const { open, ...toggles } = useOpen();
  return (
    <>
      <Button look="inside" icon="info" label="Event info" opens={{ id, kind: 'dialog', open }} />
      <Panel id={id} label="Event info" kind="dialog" {...toggles}>
        <div className="p-2 whitespace-normal">
          <Pairs facts={facts} />
        </div>
      </Panel>
    </>
  );
}
