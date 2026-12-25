import { useState } from 'react';
import type { Pin } from '#page/pieces/file-type.ts';
import { PinButton, Spots, type Box } from '#page/pieces/spots.tsx';
import { Named, type Topic } from '#example/look-dev/topic.tsx';
import { PICTURE } from './thumb.tsx';

const pinOf = (id: string, number: string, text: string, resolved = false): Pin => ({
  id,
  number,
  text,
  spot: {},
  resolved,
});
const SUN = pinOf('sun', '1', 'The sun should stand lower.');
const HILL = pinOf('hill', '2', 'This hill hides the path.');
const ROAD = pinOf('road', '3', 'Make it a little lighter.', true);
const ON_PICTURE: readonly { pin: Pin; box: Box }[] = [
  { pin: SUN, box: [0.75, 0.25, 0, 0] },
  { pin: HILL, box: [0.2, 0.42, 0.25, 0.3] },
  { pin: ROAD, box: [0.55, 0.8, 0, 0] },
];

function Picture({ points = false }: { points?: boolean }) {
  const [chosen, choose] = useState('hill');
  const [drawn, draw] = useState<Box>();
  const own = drawn ? [{ pin: pinOf('draft', '+', 'What you are about to say'), box: drawn }] : [];
  return (
    <div className="relative w-full">
      <Spots
        spots={points ? own : ON_PICTURE}
        chosen={points ? 'draft' : chosen}
        choose={choose}
        point={points ? draw : undefined}
      >
        <img src={PICTURE} alt="Hills under a sun" draggable={false} className="block w-full" />
      </Spots>
    </div>
  );
}

const Alone = ({ pin, chosen = false }: { pin: Pin; chosen?: boolean }) => (
  <PinButton pin={pin} chosen={chosen} choose={() => {}} />
);

export default [
  {
    name: 'Pin',
    about: 'Stands where a comment points, with its number. Beside the comment it is the same one.',
    shown: (
      <Named
        rows={[
          ['Open', <Alone key="open" pin={SUN} />],
          ['Chosen', <Alone key="chosen" pin={SUN} chosen />],
          ['Resolved', <Alone key="resolved" pin={ROAD} />],
        ]}
      />
    ),
  },
  {
    name: 'Comments on a picture',
    about: 'A pin for a point, and a frame around a part. Press one to choose it.',
    shown: <Picture />,
  },
  {
    name: 'Pointing at a picture',
    about: 'While you say what a comment is about: a click for a point, a drag for a part.',
    shown: <Picture points />,
  },
] satisfies Topic[];
