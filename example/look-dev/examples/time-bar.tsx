import { useMemo, useState } from 'react';
import { sayClock } from '#page/pieces/clock.ts';
import { PlayButton } from '#page/pieces/play-button.tsx';
import { PinButton } from '#page/pieces/spots.tsx';
import { TimeBar, type Mark } from '#page/pieces/time-bar.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { pretend } from './pretend.ts';

const SECONDS = 5;
/** Two bells, the second one softer. */
const WAVE = Array.from({ length: 400 }, (_, i) => {
  const [since, loud] = i < 180 ? [i, 1] : [i - 180, 0.6];
  return loud * Math.exp(-since / 60) * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.7)));
});
const MARKS = [
  { id: 'first', text: 'The first bell starts at once.', at: { from: 0.05 } },
  { id: 'fade', text: 'It fades too fast here.', at: { from: 1.4, until: 2.1 } },
  { id: 'second', text: 'The second one can be louder.', at: { from: 3.2 } },
];

const markOf = (id: string, at: Pick<Mark, 'from' | 'until'>, more: Omit<Mark, 'id' | 'from' | 'until'>): Mark => ({
  id,
  ...at,
  ...more,
});

function Plays({ wave = false, marks = false, points = false }: { wave?: boolean; marks?: boolean; points?: boolean }) {
  const [playing, setPlaying] = useState(false);
  const player = useMemo(() => pretend(SECONDS, 1.8, setPlaying), []);
  const [chosen, choose] = useState('fade');
  const [said, say] = useState('');
  const shown = MARKS.map(({ id, text, at }, i) =>
    markOf(id, at, {
      chosen: id === chosen,
      pin: (
        <PinButton
          pin={{ id, number: `${i + 1}`, text, spot: {}, resolved: false }}
          chosen={id === chosen}
          choose={choose}
        />
      ),
    }),
  );
  const point = (from: number, until?: number) =>
    say(until === undefined ? sayClock(from) : `${sayClock(from)} to ${sayClock(until)}`);
  return (
    <div className="flex items-center gap-3">
      <PlayButton does={playing ? 'pause' : 'play'} press={playing ? player.pause : player.play} />
      <div className={`flex flex-1 items-center ${wave ? 'h-sample' : ''}`}>
        <TimeBar
          seconds={SECONDS}
          follow={player.follow}
          seek={player.seek}
          letGo={player.play}
          {...(wave && { wave: WAVE })}
          {...(marks && { marks: shown })}
          {...(points && { point })}
        />
      </div>
      {said}
    </div>
  );
}

function OnCard() {
  const [playing, setPlaying] = useState(false);
  const player = useMemo(() => pretend(SECONDS, 0, setPlaying), []);
  return (
    <div className="flex items-center gap-3">
      <PlayButton does={playing ? 'stop' : 'play'} name="harbor-bell.ogg" press={playing ? player.stop : player.play} />
      <div className="h-sample flex-1">
        <TimeBar small seconds={SECONDS} follow={player.follow} seek={player.seek} letGo={player.play} wave={WAVE} />
      </div>
    </div>
  );
}

export default [
  {
    name: 'Time bar',
    about: 'How far something is that plays. Drag it to go somewhere else. Only one of these plays at a time.',
    shown: <Plays />,
  },
  {
    name: 'With comments',
    about: 'One about a moment has a line there, and one about a stretch covers it.',
    shown: <Plays marks />,
  },
  {
    name: 'Pointing at a moment',
    about: 'While you say what a comment is about: a click for a moment, a drag for a stretch.',
    shown: <Plays points />,
  },
  {
    name: 'Wave',
    about: 'The time bar of a sound, with comments, while pointing, and on a card.',
    shown: (
      <div className="grid gap-4">
        <Plays wave marks />
        <Plays wave points />
        <OnCard />
      </div>
    ),
  },
] satisfies Topic[];
