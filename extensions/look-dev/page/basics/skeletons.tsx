import { useState } from 'react';
import { SkeletonLine, SkeletonBox, Button, Entries, Entry, EntryComing, Skeleton } from '#page/for-pieces.ts';
import { Captioned, Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const Flags = () => (
  <Entries>
    <Entry name="Flags" says="Make and review flags." quiet="1.2.0 · Bakers">
      <Button>Install</Button>
    </Entry>
  </Entries>
);

const FlagsComing = () => (
  <Skeleton>
    <Entries>
      <EntryComing />
    </Entries>
  </Skeleton>
);

const Shapes = () => (
  <Example name="Shapes" about="Lines stand in for text. Boxes stand in for everything else.">
    <Captioned
      of={[
        [
          'Line',
          <div key="line" className="w-menu">
            <Skeleton>
              <SkeletonLine length="whole" />
              <SkeletonLine length="long" />
            </Skeleton>
          </div>,
        ],
        [
          'Box',
          <Skeleton key="box">
            <SkeletonBox size="h-control-2 w-share" />
          </Skeleton>,
        ],
      ]}
    />
  </Example>
);

export default function Skeletons() {
  const [loading, setLoading] = useState(true);
  return (
    <Topic
      name="Skeleton"
      about="Matches the shape and size of loading content so the layout does not shift. Appears only when loading takes a moment."
    >
      <Example name="Settings row" about="Mirrors the layout of the loaded row." wide>
        <Captioned
          of={[
            [
              'Loading',
              <div key="coming" className="w-list max-w-full">
                <FlagsComing />
              </div>,
            ],
            [
              'Loaded',
              <div key="there" className="w-list max-w-full">
                <Flags />
              </div>,
            ],
          ]}
        />
      </Example>
      <Shapes />
      <Example name="In use" about="Switches between loading and loaded." wide>
        {loading ? <FlagsComing /> : <Flags />}
        <span>
          <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish loading' : 'Load again'}</Button>
        </span>
      </Example>
    </Topic>
  );
}
