import { Button, Entries, Entry, More, Notice, Section, WebLink } from '#page/for-pieces.ts';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

const nothing = () => {};
const repo = { name: 'Open repo', href: 'https://example.com/flags' };

const Flags = () => (
  <Entry name="Flags" says="Make and review flags." quiet="1.2.0 · Bakers">
    <Button look="main">Update to 1.3.0</Button>
    <More name="Flags" deeds={[repo]} last={[{ name: 'Remove from project', onChoose: nothing }]} />
  </Entry>
);

const Props = ({ failed }: { failed?: string }) => (
  <Entry name="Props" quiet="0.4.0" notice={failed !== undefined && <Notice tone="red">{failed}</Notice>}>
    <More
      name="Props"
      deeds={[]}
      last={[
        {
          name: 'Uninstall',
          onChoose: nothing,
          asks: { title: 'Uninstall Props from this computer?', isDangerous: true },
        },
      ]}
    />
  </Entry>
);

export default function SettingsList() {
  return (
    <Topic
      name="Settings list"
      about="Settings rows with details on the left and an action button and menu on the right."
    >
      <Example name="Section" about="An optional link appears directly under the section heading." wide>
        <div className="framed sections">
          <Section title="Bakers" under={<WebLink href={HERE}>example.com/bakers</WebLink>} first>
            <Entries>
              <Flags />
              <Props />
            </Entries>
          </Section>
        </div>
      </Example>
      <Example name="Row error" about="Appears directly below the affected row.">
        <Entries>
          <Props failed="Could not reach https://example.com/props" />
        </Entries>
      </Example>
    </Topic>
  );
}
