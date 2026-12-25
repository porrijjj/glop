/** An open file as its type draws it, with everything the viewer adds to that. */
import { useEffect, useEffectEvent, useMemo, type ComponentProps } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { FileType, Given, Load, Pane } from '#page/pieces/file-type.ts';
import type { Aim } from './aim.ts';
import { Buttons } from './buttons.tsx';
import { FilePane } from './file-place.tsx';
import type { Kept } from './kept.ts';
import { PlayerRow } from './player-row.tsx';
import { pinsOf, type Talk } from './talk.ts';

interface Props {
  look: FileType;
  type: string;
  file: File;
  kept: Kept;
  load: Load;
  /** Hears what the type found out about the file. */
  learn: (measured: Pane['measured']) => void;
  /** Hears which movements a model has. */
  learnClips: (names: readonly string[] | undefined) => void;
  talk: Talk | undefined;
  aim: Aim;
  buttons: Omit<ComponentProps<typeof Buttons>, 'file' | 'kept' | 'talk' | 'own' | 'canFill'>;
}

const NONE: Readonly<Record<string, boolean>> = {};
const nothing = (): undefined => {};

export function Drawn({ look, type, file, kept, load, learn, learnClips, talk, aim, buttons }: Props) {
  const { repeats = NONE, keepRepeats } = kept;
  const isRepeating = repeats[type] ?? look.repeats ?? false;
  const { comments, spot } = talk ?? {};
  const pins = useMemo(() => pinsOf(comments, spot, aim.chosen), [comments, spot, aim.chosen]);
  const given: Given = {
    files: [file],
    frame: ([pane]) => pane && <FilePane pane={pane} file={file} learn={learn} />,
    pins,
    chosen: aim.chosen,
    choose: aim.choose,
    point: aim.pointing ? aim.point : undefined,
    before: kept.before,
    choices: undefined,
    keepChoices: nothing,
    repeats: isRepeating,
    wheel: true,
    load,
    show: nothing,
    shelf: nothing,
    linkTo: nothing,
    near: true,
  };
  // oxlint-disable-next-line react/hooks -- another type is opened anew, so it is always the same one here
  const { view, buttons: own, player, seen } = look.useFull(given);
  const { whenLeft } = kept;
  const ask = useEffectEvent(() => seen?.());
  useEffect(() => whenLeft(() => ask()), [whenLeft]);
  const names = player?.clips?.names;
  useEffect(() => learnClips(names), [learnClips, names]);
  return (
    <div className="relative flex min-h-0 flex-col">
      <div className="min-h-0 flex-1">{view}</div>
      {aim.pointing && <output className="hint">{(aim.missed ? look.missed : undefined) ?? look.hint}</output>}
      {player && (
        <PlayerRow
          player={player}
          pins={pins}
          aim={aim}
          repeats={isRepeating}
          turnRepeat={() => keepRepeats({ ...repeats, [type]: !isRepeating })}
        />
      )}
      <Buttons file={file} kept={kept} talk={talk} {...buttons} own={own} canFill={look.fullScreen === true} />
    </div>
  );
}
