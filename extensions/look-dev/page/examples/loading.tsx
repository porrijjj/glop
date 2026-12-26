import { useState } from 'react';
import { Button, Loading } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

function Try() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="stack narrow">
      <div className="three-across">
        <div className="sample-file deep">
          <Loading loading={loading} icon="shapes" />
        </div>
        <div className="sample-file deep">
          <Loading loading={loading} icon="shapes" share={0.42} />
        </div>
        <div className="sample-file deep">
          <Loading loading={loading} icon="image" small />
        </div>
      </div>
      <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish' : 'Reload'}</Button>
    </div>
  );
}

export default [
  {
    name: 'Loading indicator',
    about: 'Appears after a short delay to avoid flickering, shows progress when available, and fades out smoothly.',
    shown: <Try />,
  },
] satisfies Topic[];
