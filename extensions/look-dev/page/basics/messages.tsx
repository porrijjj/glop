import { useEffect, useState } from 'react';
import { Button, hideToast, Middle, Notice, Says, showToast, Toast } from '#page/for-pieces.ts';
import { Captioned, Example, Topic } from '#extensions/look-dev/page/topic.tsx';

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
        about="Appears at the bottom of the page, above any popup, for page-wide notices. Ongoing problems disappear automatically once they end; one-time notices stay until you close them."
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
