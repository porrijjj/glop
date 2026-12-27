import { useState } from 'react';
import { Bar, Block, Button, Entries, Entry, EntryComing, Skeleton } from '#page/for-pieces.ts';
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
  <Example name="Shapes" about="Bars are lines of text. Blocks are everything else.">
    <Captioned
      of={[
        [
          'Bar',
          <div key="bar" className="w-menu">
            <Skeleton>
              <Bar length="whole" />
              <Bar length="long" />
            </Skeleton>
          </div>,
        ],
        [
          'Block',
          <Skeleton key="block">
            <Block size="h-control-2 w-share" />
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
      about="Stands in for any part of the interface that is loading, in the same shape and size, so nothing moves when it is there. Appears only when loading takes a moment."
    >
      <Example name="Settings row" about="A placeholder is made from the piece it stands in for." wide>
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
