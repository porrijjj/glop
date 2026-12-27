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
      about="Only for a file or picture that replaces its preview. Appears only when loading takes a moment to avoid flicker, sized to the file so the layout does not shift. Everything else uses a skeleton."
    >
      <Example name="Progress ring" about="Spins while a file loads and shows progress when the file size is known.">
        <Captioned
          of={[
            ['Unknown size', ring({})],
            ['Known size', ring({ share: 0.42 })],
            ['Thumbnail', ring({ small: true }), 'Icon only, no ring'],
          ]}
        />
      </Example>
      <Example name="Loading placeholder" about="Shown behind the progress ring until the file loads.">
        <Captioned
          of={[
            ['With thumbnail', coming(boat.preview)],
            ['Without thumbnail', coming(null)],
          ]}
        />
        <span>
          <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish loading' : 'Load again'}</Button>
        </span>
      </Example>
    </Topic>
  );
}
