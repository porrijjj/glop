/** One thing that happened, in a log about many records. */
import type { ComponentProps } from 'react';
import type { Event as Happened, Who } from '#calls/shapes/activity.ts';
import type { About } from '#page/data/lines.ts';
import { Markdown } from '#page/pieces/markdown.tsx';
import { Event } from '#page/pieces/timeline.tsx';
import { statusOf, type Shown } from './facts.tsx';
import { ByWhom, What } from './event-words.tsx';
import { Files } from './files.tsx';
import { namedIn, signOf } from './named.ts';
import { Results } from './results.tsx';

interface Props {
  shown: Shown;
  event: Happened;
  /** What stands beside the record it is about. */
  beside: About[Happened['record']] | undefined;
  /** The last of its day. */
  last: boolean;
  /** Whether its results are open. */
  fold: ComponentProps<typeof Results>['fold'];
}

export function RecordEvent({ shown, event, beside, last, fold }: Props) {
  const { byId, names, linkTo } = shown;
  const { at, who, record: id, text, files, results } = event;
  const record = names[id];
  const isWritten = (text ?? files ?? results) !== undefined;
  const says = <What shown={shown} event={event} />;
  const area = areaOf(shown, beside);
  return (
    <Event
      dot={dotOf(shown, event)}
      last={last}
      about={{
        name: record?.name ?? id,
        ...(record && { record: { id, href: linkTo(id) } }),
        picture: { widest: 'cover', ...(record && signOf(byId, record)) },
      }}
      {...(isWritten && { says })}
      facts={[
        ...(isWritten ? [] : [{ id: 'says', value: says, goesOn: true }]),
        ...(who ? [{ id: 'who', value: <ByWhom shown={shown} who={who} /> }] : []),
        ...(area === undefined ? [] : [{ id: 'area', value: area }]),
      ]}
      at={at}
      {...(who?.note !== undefined && { note: who.note })}
      info={who ? infoOf(shown, who) : []}
    >
      {isWritten ? (
        <>
          {text !== undefined && (
            <div className="mt-1">
              <Markdown text={text} wide />
            </div>
          )}
          {files && <Files files={files} />}
          {results && <Results results={results} fold={fold} />}
        </>
      ) : undefined}
    </Event>
  );
}

/** Where the step it is about stood then, or else the record. */
function dotOf(shown: Shown, { status, workflow }: Happened) {
  const step = workflow === undefined ? undefined : shown.byId.workflow.get(workflow);
  return step ?? statusOf(shown, status).status ?? {};
}

function areaOf({ byId, names }: Shown, beside: Props['beside']) {
  const property = byId.properties.get('area');
  return property && beside?.area !== undefined ? namedIn(byId, names, property, String(beside.area)).name : undefined;
}

/** What else is known about who did it, in the order of the properties. */
const infoOf = ({ byId }: Shown, { info }: Who) =>
  byId.setup.properties.flatMap(({ id, name }) => {
    const value = info[id];
    return value === undefined ? [] : [{ id, name, value }];
  });
