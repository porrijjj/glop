/** What Glopper is doing and what it did, behind a button beside the name of the page. What is wrong right now is in Warnings. */
import { useId, type ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { usePlaceIn } from '#page/data/address.ts';
import { useChanges } from '#page/data/changes.ts';
import { toLine } from '#page/data/line-link.ts';
import { type Job, type Past, useEarlier, useNow } from '#page/data/notifications.ts';
import { Button } from '#page/pieces/button.tsx';
import { GoesOn, Happened } from '#page/pieces/notification.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';

const LABEL = 'Notifications';

export function Notifications({ project }: { project: ProjectId | undefined }) {
  useChanges(project);
  return <NotificationsButton now={useNow()} earlier={useEarlier(project)} />;
}

interface Props {
  now: readonly Pick<Job, 'id' | 'title' | 'says' | 'share'>[];
  earlier: readonly Past[];
}

/** It is always there. While something takes long it says so, with how far the first one is that knows. */
export function NotificationsButton({ now, earlier }: Props) {
  const id = useId();
  const panel = useOpen();
  const share = now.find((one) => one.share !== undefined)?.share;
  return (
    <span className={`flex flex-none tabular-nums ${now.length > 0 ? 'text-blue' : 'text-soft'}`}>
      <Button
        look="plain"
        icon="bell"
        turning={now.length > 0}
        label={LABEL}
        opens={{ id, kind: 'dialog', open: panel.open }}
      >
        {share === undefined ? undefined : (
          <>
            {Math.floor(share * 100)}%<span className="sr-only"> {LABEL}</span>
          </>
        )}
      </Button>
      <Panel id={id} label={LABEL} kind="dialog" {...panel}>
        <div className="grid w-glance max-w-full gap-3 p-2">
          {now.length === 0 && earlier.length === 0 && <p className="text-soft">No notifications yet.</p>}
          {now.length > 0 && (
            <Lines name="Now">
              {now.map((one) => (
                <GoesOn key={one.id} {...one} />
              ))}
            </Lines>
          )}
          {earlier.length > 0 && (
            <Lines name="Earlier">
              {earlier.map((one) => (
                <Earlier key={`${one.id} ${one.at}`} {...one} />
              ))}
            </Lines>
          )}
        </div>
      </Panel>
    </span>
  );
}

const Lines = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="grid gap-2 border-line not-first:border-t not-first:pt-3">
    <h2 className="text-1 font-2 text-soft">{name}</h2>
    <ul className="grid gap-3">{children}</ul>
  </section>
);

function Earlier({ about, ...rest }: Past) {
  const place = usePlaceIn();
  return <Happened {...rest} about={about && { name: about.name, ...toLine(place, about) }} />;
}
