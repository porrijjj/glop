import { useEffect, useState } from 'react';
import { Button, hideToast, Middle, Notice, NotificationsButton, Says, showToast, Toast } from '#page/for-pieces.ts';
import { Captioned, Example, Open, Topic } from '#extensions/look-dev/page/topic.tsx';

const AWAY = { title: 'Connection lost', says: 'Reconnecting…' };
const STUCK = { title: 'Can’t refresh' };
const FAILED = {
  title: 'Couldn’t update Glopper to 0.2.0',
  says: 'There isn’t enough free disk space. Free up some space and try again.',
};
const LINKED = {
  title: 'Comment could not be resolved',
  about: { name: 'Place lanterns along the pier', href: location.hash, onClick: () => {} },
  says: 'There isn’t enough free disk space. Free up some space and try again.',
};
const LOADS = { id: 'install', title: 'Installing Flags' };
const DOWNLOADS = {
  id: 'download',
  title: 'Downloading Glopper 0.2.0',
  says: '18 of 96 MB',
  share: 18 / 96,
};
const PAST = [
  {
    id: 'reaction',
    title: 'Your reaction could not be updated',
    says: FAILED.says,
    isProblem: true,
    at: '2026-07-14T10:42:00',
  },
  { id: 'update', title: 'Flags updated to 1.3.0', isProblem: false, at: '2026-07-14T10:15:00' },
  { id: 'lost', title: 'Connection lost for 12 seconds', isProblem: false, at: '2026-07-13T18:03:00' },
];
const NONE: readonly never[] = [];
const TRIED = 'look-dev';
const CLOSED = 'look-dev-closed';
const nothing = () => {};

/** The real ones, at the bottom of this page. */
function Try() {
  const [isOn, setOn] = useState(false);
  useEffect(
    () => () => {
      hideToast(TRIED);
      hideToast(CLOSED);
    },
    [],
  );
  const turn = () => {
    if (isOn) hideToast(TRIED);
    else showToast(TRIED, AWAY);
    setOn(!isOn);
  };
  return (
    <div className="flex flex-wrap gap-2">
      <Button on={isOn} onClick={turn}>
        Show toast
      </Button>
      <Button onClick={() => showToast(CLOSED, { ...FAILED, onClose: nothing })}>Show toast with close button</Button>
    </div>
  );
}

const Listed = () => (
  <Example
    name="Notifications"
    about="Opens from the button beside the page name. Shows what is happening now and what happened earlier. The button shows a ring when something takes longer than two seconds, and a percentage when progress is known."
  >
    <Captioned
      of={[
        ['Nothing going on', <NotificationsButton key="none" now={NONE} earlier={PAST} />],
        ['Taking a while', <NotificationsButton key="long" now={[LOADS]} earlier={PAST} />],
        ['With progress', <NotificationsButton key="share" now={[DOWNLOADS]} earlier={PAST} />],
        [
          'Open',
          <Open key="open">
            <NotificationsButton now={[DOWNLOADS, LOADS]} earlier={PAST} />
          </Open>,
        ],
        [
          'Empty',
          <Open key="empty">
            <NotificationsButton now={NONE} earlier={NONE} />
          </Open>,
        ],
      ]}
    />
  </Example>
);

export default function Messages() {
  return (
    <Topic name="Feedback" about="Explains what happened in context and what to do next.">
      <Example
        name="Notice"
        about="Appears above the content it refers to. Neutral for info, green for success, amber for warnings, and red for errors."
      >
        <Notice tone="plain">No open comments on this step.</Notice>
        <Notice tone="green">Front outline matches the lantern sketch.</Notice>
        <Notice tone="amber">Files changed after this report. Review again.</Notice>
        <Notice tone="red">Could not load the lantern.</Notice>
      </Example>
      <Example
        name="Toast"
        about="Appears at the bottom of the page, above any popup, for page-wide notices. Ongoing problems disappear automatically once they end; one-time notices stay until you close them. Either way, they stay listed in Notifications."
      >
        <Captioned
          of={[
            ['With details', <Toast key="details" {...AWAY} />],
            ['Title only', <Toast key="title" {...STUCK} />],
            ['With close button', <Toast key="close" {...FAILED} onClose={nothing} />],
            ['With link', <Toast key="link" {...LINKED} onClose={nothing} />],
          ]}
        />
        <Try />
      </Example>
      <Listed />
      <Example name="Empty page" about="Centered message shown when a page has no content.">
        <div className="framed low-room">
          <Middle>
            <Says>No projects yet.</Says>
          </Middle>
        </div>
      </Example>
    </Topic>
  );
}
