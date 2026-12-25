import { useState } from 'react';
import { Button } from '#page/pieces/button.tsx';
import { Loading } from '#page/pieces/loading.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

function Try() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="grid justify-items-start gap-3">
      <div className="three-across w-full">
        <div className="sample-file relative bg-deep">
          <Loading loading={loading} icon="shapes" />
        </div>
        <div className="sample-file relative bg-deep">
          <Loading loading={loading} icon="shapes" share={0.42} />
        </div>
        <div className="sample-file relative bg-deep">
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
