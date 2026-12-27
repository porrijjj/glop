import { Button, Entries, Entry, More, Notice } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

const nothing = () => {};
const repo = { name: 'Open repo', href: 'https://example.com/flags' };

export default [
  {
    name: 'Settings list',
    about: 'Rows in a settings screen with details on the left, and one button and a menu at the end of the row.',
    shown: (
      <Entries>
        <Entry name="Flags" says="Make and review flags." quiet="1.2.0 · Bakers">
          <Button look="main">Update to 1.3.0</Button>
          <More name="Flags" deeds={[repo]} last={{ name: 'Remove from project', onChoose: nothing }} />
        </Entry>
        <Entry
          name="Props"
          quiet="0.4.0"
          notice={<Notice tone="red">Could not reach https://example.com/props</Notice>}
        >
          <More
            name="Props"
            deeds={[]}
            last={{ name: 'Uninstall', onChoose: nothing, asks: <p>Uninstall Props from this computer?</p> }}
          />
        </Entry>
      </Entries>
    ),
  },
] satisfies Topic[];
