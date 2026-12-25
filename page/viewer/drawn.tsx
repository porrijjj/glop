/** An open file as its type draws it, or two that are seen as one, with everything the viewer adds to that. */
import { useEffect, useEffectEvent, useMemo, type ComponentProps } from 'react';
import type { FileType, Full, Given, Load } from '#page/pieces/file-type.ts';
import type { Aim } from './aim.ts';
import { Buttons } from './buttons.tsx';
import { Frames, type Learn } from './frames.tsx';
import type { Kept, Sight } from './kept.ts';
import { PlayerRow } from './player-row.tsx';
import { wayOf, type Files } from './sides.ts';
import { pinsOf, type Talk } from './talk.ts';

interface Props {
  look: FileType;
  type: string;
  files: Files;
  kept: Kept;
  /** What the page remembers of what somebody saw here. */
  sight: Sight;
  load: Load;
  /** Hears what the type found out about each file. */
  learn: Learn;
  /** Hears which movements a model has. */
  learnClips: (names: readonly string[] | undefined) => void;
  talk: Talk | undefined;
  aim: Aim;
  buttons: Omit<ComponentProps<typeof Buttons>, 'file' | 'kept' | 'talk' | 'own' | 'canFill' | 'asOne'>;
}

const NONE: Readonly<Record<string, boolean>> = {};
const nothing = (): undefined => {};

export function Drawn({ look, type, files, kept, sight, load, learn, learnClips, talk, aim, buttons }: Props) {
  const { repeats = NONE, keepRepeats } = kept;
  const isRepeating = repeats[type] ?? look.repeats ?? false;
  const { comments, spot } = talk ?? {};
  const pins = useMemo(() => pinsOf(comments, spot, aim.chosen), [comments, spot, aim.chosen]);
  const given: Given = {
    files,
    frame: (panes) => <Frames panes={panes} files={files} learn={learn} kept={kept} />,
    stands: files.length === 1 ? 'alone' : wayOf(kept.comparison?.way) === 'beside' ? 'beside' : 'over',
    pins,
    chosen: aim.chosen,
    choose: aim.choose,
    point: aim.pointing ? aim.point : undefined,
    before: sight.before,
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
  useWhenLeft(sight, seen);
  const names = player?.clips?.names;
  useEffect(() => learnClips(names), [learnClips, names]);
  const asOne = files.length === 2;
  const canFill = look.fullScreen === true;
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
      <Buttons file={files[0]} kept={kept} talk={talk} {...buttons} own={own} canFill={canFill} asOne={asOne} />
    </div>
  );
}

function useWhenLeft({ whenLeft }: Sight, seen: Full['seen']) {
  const ask = useEffectEvent(() => seen?.());
  useEffect(() => whenLeft(() => ask()), [whenLeft]);
}
