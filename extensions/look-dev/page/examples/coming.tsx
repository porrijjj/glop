import { useState } from 'react';
import { Button, Coming } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { PICTURE } from './thumb.tsx';

function Try() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="stack narrow">
      <div className="three-across">
        <div className="sample-file deep">
          <Coming file={{ preview: PICTURE }} loading={loading} icon="shapes" behind="bg-deep" />
        </div>
        <div className="sample-file deep">
          <Coming file={{ preview: null }} loading={loading} icon="shapes" />
        </div>
      </div>
      <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish' : 'Load again'}</Button>
    </div>
  );
}

export default [
  {
    name: 'In the place of a file',
    about: 'Until the file is there, its small picture stands for it. Without one, the icon of its type does.',
    shown: <Try />,
  },
] satisfies Topic[];
