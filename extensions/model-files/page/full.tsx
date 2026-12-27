/** A model in the viewer, or two that are compared. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { z } from 'zod';
import type { File, Full, Given, Pane, Player } from '#page/for-extensions.ts';
import { choicesOf, hiddenOf, NOTHING_HIDDEN, Options, type Hidden } from './options.tsx';
import { Pins, useSpots, view, type Spots } from './pins.tsx';
import { Sheet } from './sheet.tsx';
import { Stage, type Now, type Seen } from './stage.ts';
import { useModel } from './use-model.ts';

const seen = z.object({
  view: view.optional(),
  clip: z.string().optional(),
  time: z.number().optional(),
  hidden: z.object({ off: z.array(z.string()), solo: z.string().optional() }),
});

const playerOf = (stage: Stage, { seconds, playing, clips }: Now, clip: string, spots: Spots): Player => ({
  seconds,
  playing,
  play: stage.movement.play,
  pause: stage.movement.pause,
  seek: stage.movement.seek,
  follow: stage.movement.follow,
  marks: spots.flatMap(({ pin, place: { time, until }, place }) =>
    time !== undefined && stage.isOfClip(place)
      ? [{ pin: pin.id, from: time, ...(until !== undefined && { until }) }]
      : [],
  ),
  spotAt: (from, until) => stage.moment(from, until),
  clips: { names: clips, now: clip, choose: stage.choose },
});

export function useFull(given: Given): Full {
  const { files, frame, stands, chosen, choose, point: tell, choices: kept, keepChoices, wheel, repeats } = given;
  const { before, near, load } = given;
  const [first, second] = files;
  const [back] = useState(() => seen.safeParse(before).data);
  const [stage] = useState(() => new Stage(files.length, back));
  const [hidden, hide] = useState<Hidden>((chosen === undefined ? back?.hidden : undefined) ?? NOTHING_HIDDEN);
  const now = useSyncExternalStore(stage.follow, stage.now);
  const states = [
    useModel({ stage, n: 0, file: first, load, near }),
    useModel({ stage, n: 1, file: second, load, near }),
  ] as const;
  const spots = useSpots(stage, given, () => hide(NOTHING_HIDDEN));

  const choices = choicesOf(kept);
  const { surface, light, grid } = choices;
  useEffect(() => stage.dress({ surface, light, grid }), [stage, surface, light, grid]);
  useEffect(() => stage.hide(new Set(hiddenOf(hidden, now.objects))), [stage, hidden, now.objects]);
  useEffect(() => stage.set({ wheel, repeats, stands }), [stage, wheel, repeats, stands]);
  useEffect(() => {
    addEventListener('resize', stage.newRoom);
    return () => removeEventListener('resize', stage.newRoom);
  }, [stage]);

  const paneOf = (file: File, n: 0 | 1): Pane => ({
    state: states[n],
    shows: (
      <div className="model-stage">
        <Sheet
          stage={stage}
          n={n}
          says={`${file.name}, 3D model. Drag to rotate${wheel ? ', scroll to zoom' : ''}`}
          does={n === 0 && tell ? 'points' : 'turns'}
          point={n === 0 ? tell : undefined}
          className="model-behind model-sheet"
        />
        {n === 0 && <Pins stage={stage} spots={spots} chosen={chosen} choose={choose} />}
      </div>
    ),
  });
  return {
    view: frame(second ? [paneOf(first, 0), paneOf(second, 1)] : [paneOf(first, 0)]),
    buttons: [{ icon: 'reset', label: 'Reset view', press: stage.reset }],
    options: <Options choices={choices} choose={keepChoices} objects={now.objects} hidden={hidden} hide={hide} />,
    ...(now.clip !== undefined && { player: playerOf(stage, now, now.clip, spots) }),
    seen: (): Seen & { hidden: Hidden } => ({ ...stage.seen, hidden }),
    goBack: (was) => stage.goBack(seen.safeParse(was).data?.view),
  };
}
