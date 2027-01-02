/** An HTML file that runs, such as a game. It has all of the window under the row at the top, and every key goes to it. */
import { useState } from 'react';
import { type Link, type LinkInProject, nameFrom } from '#page/data/address.ts';
import { useFile } from '#page/data/file.ts';
import { useRun } from '#page/data/run.ts';
import { Button } from '#page/pieces/button.tsx';
import { Says } from '#page/pieces/says.tsx';
import { PopupTitle } from './popup-title.tsx';

interface Props {
  link: Extract<LinkInProject, { kind: 'run' }>;
  before: Link | undefined;
  title: string;
}

export function RunOver({ link: { path }, before, title }: Props) {
  const { data } = useFile({ kind: 'file', path });
  const { shown, why, reset } = useRun(path);
  const [times, setTimes] = useState(0);
  const name = data?.file.name ?? nameFrom(path);
  const restart = () => {
    setTimes(times + 1);
    if (why !== undefined) reset();
  };
  return (
    <>
      <PopupTitle
        id={title}
        before={before}
        buttons={
          <span className="popup-buttons">
            <Button look="plain" icon="restart" label="Restart" onClick={restart} />
          </span>
        }
      >
        <span className="text-2 font-2">{name}</span>
      </PopupTitle>
      {shown !== undefined && (
        // oxlint-disable-next-line react/iframe-missing-sandbox -- `run-page.ts` writes what is in it, and that has one
        <iframe
          key={times}
          ref={(frame) => frame?.focus()} // so no key presses a button meanwhile
          src={shown}
          title={name}
          onLoad={({ currentTarget }) => currentTarget.contentDocument?.querySelector('iframe')?.focus()}
          className="min-h-0 w-full flex-1"
        />
      )}
      {why !== undefined && <Says>{why}</Says>}
    </>
  );
}
