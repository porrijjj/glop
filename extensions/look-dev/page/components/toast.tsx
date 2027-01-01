import { useEffect, useState } from 'react';
import { Button, hideToast, showToast, Toast } from '#page/for-pieces.ts';
import { HERE, type Part } from '#extensions/look-dev/page/part.tsx';

const AWAY = { title: 'Connection lost', says: 'Reconnecting…' };
const FAILED = {
  title: 'Couldn’t update Glopper to 0.2.0',
  says: 'There isn’t enough free disk space. Free up some space and try again.',
};
const nothing = () => {};
const LINKED = {
  title: 'Comment could not be resolved',
  about: { name: 'Place lanterns along the pier', href: HERE, onClick: nothing },
  says: FAILED.says,
};
const TRIED = 'look-dev';
const CLOSED = 'look-dev-closed';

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
    <div className="side-by-side">
      <Button on={isOn} onClick={turn}>
        Show toast
      </Button>
      <Button onClick={() => showToast(CLOSED, { ...FAILED, onClose: nothing })}>Show toast with close button</Button>
    </div>
  );
}

export default {
  name: 'Toast',
  about: 'Shows a page-wide message, wherever you are.',
  examples: [
    { name: 'With details', shows: <Toast {...AWAY} /> },
    { name: 'Title only', shows: <Toast title="Can’t refresh" /> },
    { name: 'With close button', size: 'half', shows: <Toast {...FAILED} onClose={nothing} /> },
    { name: 'With link', size: 'half', shows: <Toast {...LINKED} onClose={nothing} /> },
    { name: 'On this page', shows: <Try /> },
  ],
  rules: [
    'Use only for page-wide notices or a quick click that could not be saved; show anything else in a notice beside what it is about.',
    'Ongoing notices (such as a lost connection) disappear automatically; one-time notices stay until closed.',
    'It never takes focus.',
    'Everything a toast shows also stays in Notifications.',
  ],
} satisfies Part;
