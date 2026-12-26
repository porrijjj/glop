import { useMemo, useState } from 'react';
import { type Mark, PinButton, PlayButton, sayClock, TimeBar } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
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
    <div className="plays">
      <PlayButton does={playing ? 'pause' : 'play'} press={playing ? player.pause : player.play} />
      <div className={wave ? 'plays-wave' : 'plays-bar'}>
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
    <div className="plays">
      <PlayButton does={playing ? 'stop' : 'play'} name="harbor-bell.ogg" press={playing ? player.stop : player.play} />
      <div className="plays-wave">
        <TimeBar small seconds={SECONDS} follow={player.follow} seek={player.seek} letGo={player.play} wave={WAVE} />
      </div>
    </div>
  );
}

export default [
  {
    name: 'Time bar',
    about: 'Playback scrubber. Drag to seek. Only one media player plays at a time.',
    shown: <Plays />,
  },
  {
    name: 'With comments',
    about: 'Point comments show a line marker; range comments highlight the span.',
    shown: <Plays marks />,
  },
  {
    name: 'Marking a time',
    about: 'When adding a comment spot: click for a timestamp or drag for a range.',
    shown: <Plays points />,
  },
  {
    name: 'Waveform',
    about: 'Audio waveform scrubber with comment markers, range selection, and card preview.',
    shown: (
      <div className="stack loose">
        <Plays wave marks />
        <Plays wave points />
        <OnCard />
      </div>
    ),
  },
] satisfies Topic[];
