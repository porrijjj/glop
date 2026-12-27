/** An open record: its title, and everything there is to know about it. */
import {
  type File,
  Files,
  InSectionContext,
  Markdown,
  Properties,
  Section,
  show,
  Status,
  Timeline,
  TypeIcon,
  useShown,
} from '#page/for-pieces.ts';
import { HERE } from '#extensions/look-dev/page/topic.tsx';
import { logFor } from './events.ts';
import { FILES } from './files.ts';
import { typeSign } from './looks.ts';
import { names, recordOf } from './records.ts';
import { statusOf } from './setup.ts';

/** What stands in the description of those that have more to say than fits on their card. */
const MORE: Readonly<Record<string, { text: string; files: readonly File[] }>> = {
  lantern: {
    text: 'It has to read from the far end of the pier, and still hold up in the player’s hand.',
    files: [FILES.lantern, FILES.colors],
  },
};

export const Title = ({ of }: { of: string }) => {
  const { name, type } = recordOf(of);
  return (
    <h3 className="open-title">
      <TypeIcon {...typeSign(type)} title />
      {name}
    </h3>
  );
};

/** As high as what is in it, so its headings stay at the top of the page while you scroll through it. */
export function Details({ of }: { of: string }) {
  const shown = useShown()(names);
  const row = recordOf(of);
  const { text, files = [] } = MORE[of] ?? {};
  const known = show.gives.parse({ version: '1', row, sections: [], problems: [], names });
  const words = [row.about, text].filter((one) => one !== undefined).join('\n\n');
  return (
    <div className="details">
      <Title of={of} />
      {words !== '' && (
        <Section title="Description" first>
          <Markdown text={words} />
          {files.length > 0 && (
            <div className="under">
              <Files files={files} />
            </div>
          )}
        </Section>
      )}
      <Section title="Properties" first={words === ''}>
        <Properties {...{ shown, known, files }} record={row} toOrigin={() => HERE} />
      </Section>
      <Section title="Activity" first={false} beside={<Status {...statusOf(String(row.status))} size="title" />}>
        <InSectionContext value>
          <Timeline list={logFor(row)} place={`look-dev/details/${of}`} ofOne />
        </InSectionContext>
      </Section>
    </div>
  );
}
