import { useEffect, useState } from 'react';
import { Button, hideToast, Middle, Notice, Says, showToast, Toast } from '#page/for-pieces.ts';
import { Captioned, Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const AWAY = { title: 'Connection lost', says: 'Reconnecting…' };
const STUCK = { title: 'Can’t refresh' };
const TRIED = 'look-dev';

/** The real one, at the bottom of this page. */
function Try() {
  const [isOn, setOn] = useState(false);
  useEffect(() => () => hideToast(TRIED), []);
  const turn = () => {
    if (isOn) hideToast(TRIED);
    else showToast(TRIED, AWAY);
    setOn(!isOn);
  };
  return (
    <div>
      <Button on={isOn} onClick={turn}>
        Show toast
      </Button>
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
        about="Appears at the bottom of the page, above any popup, while a page-wide problem lasts. Disappears automatically when it ends."
      >
        <Captioned
          of={[
            ['With details', <Toast key="details" {...AWAY} />],
            ['Title only', <Toast key="title" {...STUCK} />],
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
