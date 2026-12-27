import { useState, type ComponentProps, type ReactNode } from 'react';
import { Button, Coming, Loading } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Captioned, Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const { boat } = FILES;

/** What it stands in front of is there from the start, and shows once it is gone. */
const Place = ({ children }: { children: ReactNode }) => (
  <div className="sample-file">
    {boat.preview !== null && <img src={boat.preview} alt="" />}
    {children}
  </div>
);

export default function LoadingFiles() {
  const [loading, setLoading] = useState(true);
  const ring = (more: Omit<ComponentProps<typeof Loading>, 'loading' | 'icon'>) => (
    <Place>
      <Loading loading={loading} icon="image" {...more} />
    </Place>
  );
  const coming = (preview: string | null) => (
    <Place>
      <Coming file={{ preview }} loading={loading} icon="image" />
    </Place>
  );
  return (
    <Topic
      name="Loading"
      about="Shown only when loading takes a moment, so a fast file never flickers, and as large as the file, so nothing moves when it arrives."
    >
      <Example
        name="Progress ring"
        about="Turns while a file loads, and says how much of it is there when that is known."
      >
        <Captioned
          of={[
            ['Size not known', ring({})],
            ['Size known', ring({ share: 0.42 })],
            ['Thumbnail', ring({ small: true }), 'Only the icon, without a ring'],
          ]}
        />
      </Example>
      <Example name="Loading placeholder" about="What stands behind the ring until the file is there.">
        <Captioned
          of={[
            ['With a thumbnail', coming(boat.preview)],
            ['Without one', coming(null)],
          ]}
        />
        <span>
          <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish loading' : 'Load again'}</Button>
        </span>
      </Example>
    </Topic>
  );
}
