/** An open file as its type draws it, or two that are seen as one, with everything the viewer adds to that. */
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, type ComponentProps } from 'react';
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
  const full = look.useFull(givenTo(props, pins, isRepeating));
  const { view, buttons: own, options, player } = full;
  useWhenLeft(sight, buttons.hasScreen, full);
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

/** What somebody zoomed or turned in full screen is only for there, also when they leave the file from it. */
function useWhenLeft({ whenLeft }: Sight, hasScreen: boolean, { seen, goBack }: Full) {
  const before = useRef<{ readonly seen: unknown }>(null);
  const goBackFrom = useEffectEvent(() => {
    if (before.current) goBack?.(before.current.seen);
  });
  const ask = useEffectEvent(() => {
    goBackFrom();
    return seen?.();
  });
  const turn = useEffectEvent((isFull: boolean) => {
    goBackFrom();
    before.current = isFull ? { seen: seen?.() } : null;
  });
  useLayoutEffect(() => turn(hasScreen), [hasScreen]);
  useEffect(() => whenLeft(() => ask()), [whenLeft]);
}

function useHears({ clips, options }: Hears, names: readonly string[] | undefined, hasOptions: boolean) {
  useEffect(() => clips(names), [clips, names]);
  useEffect(() => {
    options(hasOptions);
    return () => options(false);
  }, [options, hasOptions]);
}
