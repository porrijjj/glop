/** One thing that happened, in the log of a record, where whoever wrote something leads. */
import type { ComponentProps } from 'react';
import type { Event as Happened } from '#calls/shapes/activity.ts';
import { Event, EventPlace } from '#page/pieces/timeline.tsx';
import { Commented } from './commented.tsx';
import { dotOf, isWritten, What, Written } from './event-words.tsx';
import type { Shown } from './facts.tsx';
import { ByWhom, moreAbout } from './who.tsx';

interface Props {
  shown: Shown;
  event: Happened;
  /** The last of its day. */
  last: boolean;
  fold: ComponentProps<typeof Written>['fold'];
  /** What the address names in it: itself, or something in its thread. */
  chosen: string | undefined;
}

export function OwnEvent({ shown, event, last, fold, chosen }: Props) {
  const { at, who, comment, says } = event;
  const dot = dotOf(shown, event);
  if (comment) {
    return (
      <EventPlace dot={dot} last={last}>
        <Commented shown={shown} record={event.record} comment={comment} chosen={chosen} />
      </EventPlace>
    );
  }
  const what = { id: 'says', value: <What shown={shown} event={event} />, goesOn: true };
  const by = who && <ByWhom shown={shown} who={who} />;
  const line = { dot, last, at, chosen: chosen !== undefined, ...(who && moreAbout(shown, who)) };
  if (!isWritten(event)) return <Event {...line} facts={by ? [what, { id: 'who', value: by }] : [what]} />;
  return (
    <Event {...line} title={by ?? says} facts={by ? [what] : []}>
      <Written shown={shown} event={event} fold={fold} />
    </Event>
  );
}
