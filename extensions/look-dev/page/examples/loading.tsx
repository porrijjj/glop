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
      <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish' : 'Load again'}</Button>
    </div>
  );
}

export default [
  {
    name: 'While a file loads',
    about:
      'It shows only when it takes a moment, then long enough to be no blink, and fades away. How much is here takes the place of the icon.',
    shown: <Try />,
  },
] satisfies Topic[];
