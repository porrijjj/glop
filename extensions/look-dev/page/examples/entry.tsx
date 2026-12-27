import { Button, Entries, Entry, Notice, WebLink } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Settings list',
    about: 'Rows in a settings screen with details on the left and actions at the end of the row.',
    shown: (
      <Entries>
        <Entry
          name="Flags"
          says="Make and review flags."
          quiet={
            <>
              Version 1.2.0 · <WebLink href="https://example.com/flags">example.com/flags</WebLink>
            </>
          }
        >
          <Button look="main">Update</Button>
          <Button>Remove from project</Button>
        </Entry>
        <Entry
          name="Props"
          quiet="Version 0.4.0"
          notice={<Notice tone="red">Could not reach https://example.com/props</Notice>}
        >
          <Button>Uninstall</Button>
        </Entry>
      </Entries>
    ),
  },
] satisfies Topic[];
