/** An open file as its type draws it, or two that are seen as one, with everything the viewer adds to that. */
import { useEffect, useEffectEvent, useMemo, type ComponentProps } from 'react';
import type { FileType, Full, Given, Load } from '#page/pieces/file-type.ts';
import type { Aim } from './aim.ts';
import { Buttons } from './buttons.tsx';
import { Frames } from './frames.tsx';
import type { Kept, Sight } from './kept.ts';
import type { Hears } from './learned.ts';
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
  hears: Hears;
  talk: Talk | undefined;
  aim: Aim;
  buttons: Omit<ComponentProps<typeof Buttons>, 'file' | 'kept' | 'talk' | 'own' | 'options' | 'canFill' | 'asOne'>;
}

const NONE: Readonly<Record<string, never>> = {};
const nothing = (): undefined => {};

export function Drawn({ look, type, files, kept, sight, load, hears, talk, aim, buttons }: Props) {
  const { repeats = NONE, keepRepeats, choices = NONE, keepChoices } = kept;
  const isRepeating = repeats[type] ?? look.repeats ?? false;
  const { comments, spot } = talk ?? {};
  const pins = useMemo(() => pinsOf(comments, spot, aim.chosen), [comments, spot, aim.chosen]);
  const given: Given = {
    files,
    frame: (panes) => <Frames {...{ panes, files, kept }} behind={look.behind} learn={hears.measured} />,
    stands: files.length === 1 ? 'alone' : wayOf(kept.comparison?.way) === 'beside' ? 'beside' : 'over',
    pins,
    chosen: aim.chosen,
    choose: aim.choose,
    point: aim.pointing ? aim.point : undefined,
    before: sight.before,
    choices: choices[type],
    keepChoices: (own) => keepChoices({ ...choices, [type]: own }),
    repeats: isRepeating,
    wheel: true,
    load,
    show: nothing,
    shelf: nothing,
    linkTo: nothing,
    near: true,
  };
  // oxlint-disable-next-line react/hooks -- another type is opened anew, so it is always the same one here
  const { view, buttons: own, options, player, seen } = look.useFull(given);
  useWhenLeft(sight, seen);
  useHears(hears, player?.clips?.names, options !== undefined);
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
      <Buttons file={files[0]} {...{ kept, talk, own, options, canFill, asOne }} {...buttons} />
    </div>
  );
}

function useWhenLeft({ whenLeft }: Sight, seen: Full['seen']) {
  const ask = useEffectEvent(() => seen?.());
  useEffect(() => whenLeft(() => ask()), [whenLeft]);
}

function useHears({ clips, options }: Hears, names: readonly string[] | undefined, hasOptions: boolean) {
  useEffect(() => clips(names), [clips, names]);
  useEffect(() => {
    options(hasOptions);
    return () => options(false);
  }, [options, hasOptions]);
}
