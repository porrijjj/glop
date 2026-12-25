/** An open file as its type draws it, or two that are seen as one, with everything the viewer adds to that. */
import { useEffect, useEffectEvent, useMemo, type ComponentProps } from 'react';
import { DrawnBy } from '#page/viewer/drawn-by.tsx';
import type { Full } from '#page/pieces/file-type.ts';
import { Buttons } from './buttons.tsx';
import { givenTo, type About } from './given.tsx';
import type { Sight } from './kept.ts';
import type { Hears } from './learned.ts';
import { PlayerRow } from './player-row.tsx';
import { pinsOf, type Talk } from './talk.ts';

interface Props extends About {
  talk: Talk | undefined;
  buttons: Omit<ComponentProps<typeof Buttons>, 'file' | 'kept' | 'talk' | 'own' | 'options' | 'canFill' | 'asOne'>;
}

const NONE: Readonly<Record<string, never>> = {};

export function Drawn(props: Props) {
  const { look, type, files, kept, sight, hears, talk, aim, buttons } = props;
  const { repeats = NONE, keepRepeats } = kept;
  const isRepeating = repeats[type] ?? look.repeats ?? false;
  const { comments, spot } = talk ?? {};
  const pins = useMemo(() => pinsOf(comments, spot, aim.chosen), [comments, spot, aim.chosen]);
  // oxlint-disable-next-line react/hooks -- another type is opened anew, so it is always the same one here
  const { view, buttons: own, options, player, seen } = look.useFull(givenTo(props, pins, isRepeating));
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
      <Buttons
        file={files[0]}
        {...{ kept, talk, own, canFill, asOne }}
        {...(options !== undefined && { options: <DrawnBy extension={look.by}>{options}</DrawnBy> })}
        {...buttons}
      />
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
